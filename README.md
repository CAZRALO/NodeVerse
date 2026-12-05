# NodeVerse — 2D Mindmap & 3D Knowledge Graph

**NodeVerse** là ứng dụng tư duy trực quan đa nền tảng (**Web / PWA**, **Windows Desktop**, **Android**) hoạt động theo kiến trúc **Local-first**, cho phép bạn phác thảo **Mindmap 2D** tốc độ cao và chuyển đổi tức thì sang **Đồ thị tri thức 3D (Knowledge Graph)** trên cùng một nguồn dữ liệu.

---

## Tính năng nổi bật

- **Dữ liệu thống nhất 2D ↔ 3D:** Tạo cây phân cấp (Hierarchy) và móc nối chéo n-n (Relation) trên Canvas 2D (`@xyflow/react` + Dagre Auto-Layout) và khám phá tức thì trong không gian 3D (`3d-force-graph` + Three.js) với 3 bố cục (*Force*, *Radial*, *Tree*), Group Bubbles và tối ưu GPU cho thiết bị di động.
- **Multi-Workspace & Universe 3D:** Quản lý nhiều bảng tư duy độc lập (`WorkspaceSwitcher`), nhân bản, đổi tên và kết nối tất cả các bảng trong **Vũ trụ 3D (Universe 3D)** thông qua các `#tag` chung và `[[Wikilinks]]`.
- **Trải nghiệm Editor chuyên nghiệp:**
  - **Undo / Redo** (50 bước, `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z`), **Copy / Paste / Duplicate** (`Ctrl/Cmd+C/V/D`).
  - **Command Palette** (`Ctrl/Cmd+K`) để nhảy nhanh tới node, lọc `#tag`, chuyển bảng hoặc chạy lệnh.
  - **Context Menu** (chuột phải), **Subtree Folding** (thu gọn/mở rộng nhánh con), **Lasso Selection** cho cảm ứng, **Focus Neighborhood**, và **Tag Filter Bar**.
  - **Rich Node & Markdown:** Biểu tượng emoji, trạng thái tiến độ (`todo` / `in-progress` / `done`), liên kết URL, code block, blockquote, checklist tương tác và `[[Wikilink]]`.
- **Trợ lý AI (BYOK & Local Offline):**
  - 10 connectors AI (Google Gemini, OpenAI ChatGPT, Anthropic Claude, xAI Grok, DeepSeek, Kimi, Ollama, Antigravity, NotebookLM, Local Heuristic miễn phí không cần API key).
  - Chuyển **Văn bản / Markdown → Sơ đồ**, **Mở rộng ý tưởng Node**, **Tìm mối liên hệ ẩn** và **Hỏi đáp trên Đồ thị (Graph-RAG)**.
- **Trình chiếu & Ôn tập (Presentation & Active Recall):**
  - **Presentation Mode:** Tự động di chuyển camera qua từng nhánh trên cả 2D và 3D kèm ghi chú Markdown.
  - **Study Mode:** Làm mờ nội dung nhánh con để tự kiểm tra trí nhớ trực tiếp trên mindmap.
- **Xuất / Nhập đa định dạng:** Hỗ trợ **JSON**, **PNG (2x HD)**, **SVG Vector**, **Markdown Outline (`.md`)**, **Mermaid (`.mmd`)**, **OPML (`.opml`)**, **FreeMind (`.mm`)** và **NotebookLM**.
- **Local-first & Đồng bộ đa đám mây:**
  - Lưu tức thì vào **IndexedDB** (`Dexie.js`) không độ trễ, sẵn **PWA** cài đặt offline.
  - Đồng bộ **Pull-Merge-Push (Last-Write-Wins)** qua **Supabase Realtime** (với RLS bảo mật, chẩn đoán kết nối & Schema 1 chạm, Full Resync) hoặc **Google Drive, OneDrive, Dropbox, WPS Drive** (OAuth PKCE).
- **Cộng đồng & Chia sẻ:** Diễn đàn chia sẻ mindmap, chia sẻ qua mã `NV-XXXXXX` hoặc link nén `deflate-raw`, hỗ trợ mở thành **Bảng mới** hoặc **Chế độ Chỉ xem (Read-Only)**.
- **Đa ngôn ngữ & Giao diện:** Song ngữ **Tiếng Việt / English**, chế độ **Dark / Light** và giao diện thích ứng **Desktop / Tablet / Mobile**.

---

## Công nghệ sử dụng

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Zustand, Lucide React
- **2D / 3D Visualization:** `@xyflow/react`, `@dagrejs/dagre`, `3d-force-graph`, `three`
- **Local Database:** `dexie` (IndexedDB)
- **Cloud & Auth:** `@supabase/supabase-js` + OAuth PKCE adapters (Google Drive, OneDrive, Dropbox, WPS)
- **Cross-platform:** Tauri v2 (Windows) & Capacitor (Android)
- **Testing:** Vitest + `fake-indexeddb`

---

## Cấu trúc thư mục

```text
├── public/                 # PWA manifest, service worker, icon, theme-init.js
├── src/
│   ├── components/
│   │   ├── canvas2d/       # Canvas2D, MindNode, GroupNode, RelationEdge, CanvasContextMenu
│   │   ├── canvas3d/       # Canvas3D (Board & Universe 3D), spriteHelper
│   │   ├── forum/          # ForumView (Diễn đàn cộng đồng)
│   │   ├── layout/         # TopBar, DesktopSidebar, TabletFloatingBar, MobileBottomBar
│   │   └── ui/             # CommandPalette, WorkspaceSwitcher, AiAssistantModal, SyncModal, ShareModal...
│   ├── db/
│   │   ├── cloud/          # Google Drive, OneDrive, Dropbox, WPS Drive & OAuth PKCE
│   │   ├── authService.ts
│   │   ├── communityService.ts
│   │   ├── localDb.ts      # Dexie schema & multi-board IndexedDB helpers
│   │   └── syncService.ts  # Supabase Pull-Merge-Push LWW & Realtime
│   ├── i18n/               # Bản dịch Tiếng Việt & English
│   ├── store/              # Zustand stores (useGraphStore, useSyncStore, useAuthStore, useCommunityStore, useSettingsStore)
│   ├── types/              # TypeScript interfaces (graph, cloud, community)
│   └── utils/              # aiService, autoLayout, exportImport, graphGeometry, markdown, shareCodec, validation
├── supabase/
│   └── schema.sql          # PostgreSQL tables, RLS policies, Realtime & RPC functions
├── src-tauri/              # Tauri v2 Windows desktop shell
└── android/                # Capacitor Android project
```

---

## Cài đặt & Phát triển

### 1. Chạy bản Web / Dev

```bash
npm install
npm run dev
```

### 2. Kiểm tra TypeScript, Unit Tests & Build Production

```bash
npm run typecheck
npm test
npm run build
```

### 3. Cấu hình biến môi trường (Tùy chọn)

Sao chép `.env.example` thành `.env` nếu muốn cấu hình sẵn Supabase hoặc OAuth Client ID cho Cloud Drive (người dùng cũng có thể nhập trực tiếp trong giao diện **Cloud Sync** của ứng dụng):

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_GOOGLE_CLIENT_ID=
VITE_ONEDRIVE_CLIENT_ID=
VITE_DROPBOX_CLIENT_ID=
VITE_WPS_APP_ID=
```

Để bật đồng bộ đám mây và cộng đồng trên Supabase, hãy chạy script [`supabase/schema.sql`](supabase/schema.sql) trong **Supabase SQL Editor** và xem hướng dẫn chi tiết từng bước tại [**`docs/DATABASE_SETUP.md`**](docs/DATABASE_SETUP.md).

### 4. Đóng gói Desktop (Windows) & Mobile (Android)

```bash
# Windows Desktop (Tauri v2)
npm run tauri:dev
npm run tauri:build

# Android (Capacitor)
npm run cap:sync
npm run cap:open:android
```

---

## Phím tắt chính (2D Canvas)

| Phím tắt | Chức năng |
| :--- | :--- |
| `Ctrl / Cmd + K` | Mở Bảng lệnh nhanh (Command Palette) |
| `Ctrl / Cmd + Z` / `Ctrl + Shift + Z` | Hoàn tác (Undo) / Làm lại (Redo) |
| `Ctrl / Cmd + C` / `V` / `D` | Sao chép / Dán / Nhân bản node |
| `Double-click` vùng trống | Tạo node mới tại vị trí con trỏ |
| `Double-click` node / `F2` | Sửa tiêu đề trực tiếp |
| `Tab` / `Enter` | Tạo nhánh con / Tạo node ngang cấp |
| `Shift + Kéo chuột` | Chọn nhiều node cùng lúc |
| `Ctrl / Cmd + G` | Gom các node đang chọn thành Nhóm |
| `Delete / Backspace` | Xóa node hoặc cắt dây liên kết |
| `← / → / Space` | Chuyển slide trong Chế độ Trình chiếu |
| `Esc` | Thoát Lasso / Trình chiếu / Hủy chỉnh sửa |
