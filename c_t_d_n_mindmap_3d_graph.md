# PROJECT SPECIFICATION: NEXUS MIND (2D MINDMAP & 3D RELATIONSHIP GRAPH)

## 1. Tổng quan dự án (Project Overview)
Xây dựng ứng dụng đa nền tảng chạy mượt và đồng bộ dữ liệu theo thời gian thực trên **Windows** và **Android**, tối ưu giao diện thích ứng (Responsive) cho 3 loại màn hình: **Laptop, Tablet và Mobile**.

**Mục tiêu cốt lõi:**
- Tạo Mindmap (sơ đồ tư duy phân cấp) với thao tác cực nhanh và đơn giản.
- Tạo sơ đồ mối quan hệ tự do (Knowledge Graph) giữa nhiều đối tượng, cho phép móc nối chéo thành mạng lưới phức tạp.
- Tùy chỉnh nhanh thông tin node, kết nối/tách rời dây liên kết, và phân nhóm (Grouping) gọn gàng.
- Chuyển đổi tức thì sang chế độ xem **Sơ đồ mối quan hệ 3D** trên cùng một nguồn dữ liệu.
- Hoạt động mượt mà khi không có mạng (**Local-first**) và tự động đồng bộ qua Cloud khi có kết nối.

---

## 2. Công nghệ & Kiến trúc (Tech Stack)
Sử dụng kiến trúc **Web-core Hybrid (1 Codebase)** để đóng gói cho cả Windows và Android.

- **Core Framework:** React 18+, TypeScript, Vite.
- **Styling & UI:** Tailwind CSS, Lucide React (Icons).
- **State Management:** Zustand (kết hợp middleware lưu trữ cục bộ).
- **2D Canvas & Mindmap:** `@xyflow/react` (React Flow) + `dagre` hoặc `elkjs` (hỗ trợ Auto-layout).
- **3D Graph Visualization:** `3d-force-graph` (hoặc `react-force-graph-3d` dựa trên Three.js).
- **Local Database (Offline-first):** IndexedDB thông qua `Dexie.js`.
- **Cloud Sync & Auth:** Supabase (PostgreSQL + Realtime + Auth).
- **Desktop Packaging (Windows):** Tauri v2.
- **Mobile Packaging (Android):** Capacitor.

---

## 3. Cấu trúc thư mục đề xuất (Folder Structure)
```text
src/
├── components/
│   ├── canvas2d/         # React Flow canvas, Custom Nodes, Custom Edges, Group Container
│   ├── canvas3d/         # 3D Force Graph wrapper, camera controls, 3D node styling
│   ├── layout/           # Responsive layouts (Desktop Sidebar, Tablet Floating, Mobile BottomBar)
│   └── ui/               # Quick Editor, Radial Menu, Bottom Sheet, Modals
├── store/
│   ├── useGraphStore.ts  # Zustand store quản lý nodes, edges, groups, viewMode (2D/3D)
│   └── useSyncStore.ts   # Quản lý trạng thái đồng bộ (online/offline/syncing)
├── db/
│   ├── localDb.ts        # Cấu hình Dexie.js (IndexedDB)
│   └── syncService.ts    # Logic đồng bộ 2 chiều với Supabase
├── types/
│   └── graph.ts          # Định nghĩa TypeScript Interfaces
└── utils/
    ├── autoLayout.ts     # Thuật toán dàn trang Mindmap (Dagre)
    └── exportImport.ts   # Xuất/nhập file JSON
```

---

## 4. Mô hình dữ liệu thống nhất (Unified Data Model)
Mọi dữ liệu phải được lưu dưới dạng **Graph** để chế độ 2D Mindmap và 3D Relationship Graph dùng chung 1 nguồn dữ liệu duy nhất.

```typescript
// src/types/graph.ts

export type ViewMode = '2d' | '3d';

export interface NodeData {
  id: string;
  title: string;
  description?: string;
  color: string;
  tags: string[];
  groupId?: string | null; // Thuộc nhóm nào (nếu có)
  position2D: { x: number; y: number }; // Tọa độ cố định trên 2D
  createdAt: number;
  updatedAt: number;
  syncStatus?: 'synced' | 'dirty' | 'deleted';
}

export type EdgeType = 'hierarchy' | 'relation'; // hierarchy: nhánh mindmap | relation: móc nối tự do
export type EdgeDirection = 'none' | 'forward' | 'both';

export interface EdgeData {
  id: string;
  sourceId: string;
  targetId: string;
  label?: string; // Tên mối quan hệ (VD: "tác động đến", "thuộc về")
  type: EdgeType;
  direction: EdgeDirection;
  color?: string;
  updatedAt: number;
  syncStatus?: 'synced' | 'dirty' | 'deleted';
}

export interface GroupData {
  id: string;
  name: string;
  color: string;
  collapsed: boolean; // Thu gọn nhóm thành 1 khối hoặc mở rộng
  position2D?: { x: number; y: number };
  dimensions2D?: { width: number; height: number };
  updatedAt: number;
  syncStatus?: 'synced' | 'dirty' | 'deleted';
}
```

---

## 5. Yêu cầu tính năng chi tiết (Functional Requirements)

### 5.1. Quản lý Node nhanh (Quick Node CRUD)
- **Tạo nhanh:**
  - Chạm đúp (Double-click / Double-tap) vào vùng trống trên canvas để tạo node mới.
  - Phím tắt trên Laptop: `Tab` (tạo node con và tự nối dây), `Enter` (tạo node ngang cấp), `Delete/Backspace` (xóa node).
- **Chỉnh sửa tại chỗ (Inline Edit):** Bấm đúp vào node để sửa tiêu đề ngay lập tức.
- **Tùy chỉnh nhanh:** Đổi màu nền/viền, thêm ghi chú chi tiết (Markdown cơ bản), gắn thẻ (Tags).

### 5.2. Kết nối, Tách rời & Móc nối mối quan hệ
- **Kết nối (Connect):** Kéo từ điểm nối (Handle) của Node A sang Node B để tạo dây liên kết. Hỗ trợ 1 node nối với nhiều node khác (n-n relationship).
- **Gán nhãn mối quan hệ:** Bấm vào dây nối để nhập tên mối quan hệ (`label`), đổi kiểu mũi tên (1 chiều, 2 chiều, không mũi tên) và đổi loại nét (nét liền cho Mindmap, nét đứt cho mối quan hệ chéo).
- **Tách rời (Disconnect):** Chọn dây nối và bấm nút `X` (hoặc phím `Delete`) để cắt liên kết nhanh chóng.

### 5.3. Phân nhóm nhanh gọn (Fast Grouping)
- Hỗ trợ chọn nhiều node cùng lúc (giữ `Shift` + kéo chuột trên Laptop, hoặc chế độ khoanh vùng Lasso trên Tablet/Mobile).
- Bấm nút **"Gom nhóm"** để tạo khung bao quanh (`GroupData`).
- Kéo khung nhóm sẽ di chuyển toàn bộ node bên trong.
- Hỗ trợ nút **Thu gọn / Mở rộng (Collapse/Expand)** nhóm để làm gọn sơ đồ lớn.

### 5.4. Chế độ xem Sơ đồ mối quan hệ 3D (3D Graph View)
- Nút chuyển đổi nhanh giữa `2D View` và `3D View` trên thanh công cụ chính.
- Tự động render danh sách `Nodes` và `Edges` vào không gian 3D bằng thuật toán lực (Force-directed layout).
- Các node cùng `groupId` có cùng màu sắc và có lực hút tụ lại gần nhau hơn.
- Hiển thị nhãn mối quan hệ (`edge.label`) trên các đường nối.
- **Tương tác 3D:** Khi click/tap vào 1 node, làm nổi bật (highlight) node đó và các node liên kết trực tiếp, làm mờ phần còn lại; hỗ trợ tự động di chuyển camera (fly-to) vào node được chọn.

### 5.5. Giao diện thích ứng đa thiết bị (Responsive UX)
- **Laptop (Desktop `>= 1024px`):** Thanh công cụ dọc bên trái, bảng thuộc tính (Inspector) bên phải, hỗ trợ đầy đủ phím tắt.
- **Tablet (`768px - 1023px`):** Thanh công cụ dạng nổi (Floating Toolbar) tối giản, bảng thuộc tính dạng Drawer trượt từ cạnh phải khi chọn node. Tối ưu thao tác bút cảm ứng (Stylus).
- **Mobile (`< 768px`):** Canvas toàn màn hình. Thanh hành động chính nằm ở cạnh dưới (Bottom Navigation Bar) dễ thao tác bằng 1 tay. Chỉnh sửa chi tiết node bằng cửa sổ trượt từ dưới lên (Bottom Sheet).

### 5.6. Lưu trữ & Đồng bộ đa nền tảng (Local-first & Sync)
- Mọi thao tác CRUD phải ghi ngay lập tức vào **IndexedDB (Dexie.js)** để đảm bảo độ trễ bằng 0 (Optimistic UI) và dùng được khi offline.
- Đánh dấu bản ghi thay đổi là `dirty`. Khi có kết nối mạng, tự động đẩy lên **Supabase** và lắng nghe thay đổi từ thiết bị khác qua Supabase Realtime.
- Cơ chế giải quyết xung đột cơ bản: **Last-Write-Wins** dựa trên `updatedAt`.
- Hỗ trợ **Export / Import JSON** để sao lưu thủ công.

---

## 6. Lộ trình thực thi cho AI Agent (Implementation Phases)

Hãy thực hiện lần lượt từng giai đoạn, đảm bảo chạy ổn định và không lỗi TypeScript trước khi chuyển sang giai đoạn tiếp theo:

- **Phase 1: Project Setup & Core 2D Canvas**
  - Khởi tạo dự án Vite + React + TypeScript + Tailwind CSS.
  - Cài đặt `@xyflow/react`, `zustand`, `lucide-react`, `dexie`.
  - Tạo Data Model (`src/types/graph.ts`) và `useGraphStore.ts`.
  - Xây dựng Canvas 2D cơ bản: tạo node, sửa tên inline, kéo dây nối, cắt dây nối, lưu tự động vào IndexedDB.

- **Phase 2: Mindmap Shortcuts, Grouping & Auto-Layout**
  - Thêm phím tắt Mindmap (`Tab`, `Enter`, `Delete`).
  - Xây dựng tính năng chọn nhiều node, gom nhóm (Group container) và thu gọn/mở rộng nhóm.
  - Tích hợp `dagre` để tạo nút "Tự động sắp xếp" (Auto-layout).
  - Thêm tính năng Export/Import JSON.

- **Phase 3: 3D Relationship Graph View**
  - Cài đặt `react-force-graph-3d` (hoặc `3d-force-graph` + `three`).
  - Xây dựng component `Canvas3D` đọc trực tiếp từ `useGraphStore`.
  - Thêm nút chuyển đổi 2D/3D, tô màu theo nhóm, hiển thị nhãn liên kết và hiệu ứng highlight khi chọn node.

- **Phase 4: Responsive UI (Laptop, Tablet, Mobile)**
  - Tinh chỉnh layout theo breakpoints của Tailwind.
  - Xây dựng Bottom Bar & Bottom Sheet cho Mobile, Floating Toolbar cho Tablet.

- **Phase 5: Cloud Sync & Cross-Platform Packaging**
  - Tích hợp Supabase (Auth + Database Sync Service).
  - Cấu hình **Tauri** để build bản Windows (`.exe`/`.msi`).
  - Cấu hình **Capacitor** để build bản Android (`.apk`).

---

## 7. Lưu ý kỹ thuật & Hiệu năng (Constraints)
- **Tối ưu GPU cho Mobile ở chế độ 3D:** Giảm độ phân giải lưới hình cầu (`nodeResolution`) xuống mức vừa phải (VD: 8-12) và tắt đổ bóng phức tạp để giữ 60fps trên điện thoại tầm trung.
- **Tránh re-render thừa:** Sử dụng Zustand selectors hợp lý khi render danh sách lớn node/edge trên React Flow.