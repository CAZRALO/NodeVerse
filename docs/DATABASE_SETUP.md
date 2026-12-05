# Hướng dẫn liên kết Database & Triển khai Production cho NodeVerse

NodeVerse hoạt động theo kiến trúc **Local-first**: mọi thao tác tạo/sửa/xóa node, cạnh nối, nhóm và bảng đều ghi tức thì vào **IndexedDB (`nexus_mind_db`)** trên trình duyệt/thiết bị nên chạy mượt kể cả khi mất mạng.

Khi đưa vào sử dụng thực tế đa thiết bị (Web, Windows Desktop, Android) và bật **Cộng đồng / Diễn đàn / Chia sẻ mã `NV-XXXXXX`**, bạn liên kết ứng dụng với **Supabase (PostgreSQL + Auth + Realtime + Row-Level Security)** hoặc kết hợp thêm **Google Drive / OneDrive / Dropbox / WPS Drive**.

---

## Kiến trúc lưu trữ dữ liệu

1. **Lớp 1 — Local Database (Mặc định, không cần cấu hình):**
   - Dùng `Dexie.js` (IndexedDB `nexus_mind_db` v3) gồm các bảng: `boards`, `nodes`, `edges`, `groups`, `meta`, `users`, `forumPosts`, `forumComments`, `sharedMindmaps`.
2. **Lớp 2 — Cloud Database (Supabase PostgreSQL + Realtime):**
   - Đồng bộ 2 chiều **Pull-Merge-Push (Last-Write-Wins theo `updated_at`)** qua 4 bảng: `nexus_boards`, `nexus_groups`, `nexus_nodes`, `nexus_edges`.
   - Lưu hồ sơ, bài diễn đàn, bình luận và chia sẻ qua 4 bảng: `nv_profiles`, `nv_forum_posts`, `nv_forum_comments`, `nv_shared_mindmaps` (cùng view `nv_public_profiles` và các RPC/Trigger bảo mật).
   - Mọi bảng đều bật **Row-Level Security (RLS)** để mỗi người dùng chỉ đọc/ghi được dữ liệu thuộc về mình.
3. **Lớp 3 — Cloud Drive Backup (Tùy chọn):**
   - Lưu tệp snapshot `nodeverse-sync.json` lên Google Drive, OneDrive, Dropbox hoặc WPS Drive qua OAuth 2.0 PKCE.

---

## Phần 1: Khởi tạo Database trên Supabase (Bắt buộc)

### Bước 1.1: Tạo Project Supabase
1. Truy cập [https://supabase.com/dashboard](https://supabase.com/dashboard) và đăng nhập.
2. Nhấn **New Project**, chọn Organization, đặt tên project (ví dụ `nodeverse-prod`), nhập mật khẩu Database (lưu lại để quản trị sau này), chọn Region gần người dùng (ví dụ `Singapore (ap-southeast-1)`), rồi nhấn **Create new project**.
3. Chờ 1–2 phút để Supabase khởi tạo xong PostgreSQL.

### Bước 1.2: Lấy thông tin kết nối (`Project URL` và `anon public` key)
1. Trong Supabase Dashboard, vào **Project Settings** (biểu tượng bánh răng góc trái dưới).
2. Vào mục **Data API** (hoặc **API**) để chép **Project URL**, dạng:
   `https://<project-ref>.supabase.co`
3. Vào mục **API Keys** để chép khóa **anon / public** (hoặc Publishable key).
   > **Lưu ý bảo mật:** Tuyệt đối **không** dùng `service_role` key ở phía client (`.env` hoặc giao diện web). Chỉ dùng `anon` / `publishable` key vì mọi quyền truy cập đã được bảo vệ bằng RLS trong `supabase/schema.sql`.

### Bước 1.3: Chạy Script khởi tạo Schema (`supabase/schema.sql`)
1. Ở menu bên trái Supabase Dashboard, mở **SQL Editor** → nhấn **New query**.
2. Mở file [`supabase/schema.sql`](../supabase/schema.sql) (hoặc nhấn nút **Chép Schema SQL** ngay trong hộp thoại **Đồng bộ Cloud** của NodeVerse).
3. Dán toàn bộ nội dung vào SQL Editor và nhấn **Run** (hoặc `Ctrl + Enter`).
4. Script được thiết kế **idempotent** (có thể chạy lại nhiều lần để nâng cấp DB cũ lên v2 mà không mất dữ liệu). Sau khi chạy thành công, script sẽ tự động tạo:
   - 8 bảng (`nexus_boards`, `nexus_groups`, `nexus_nodes`, `nexus_edges`, `nv_profiles`, `nv_forum_posts`, `nv_forum_comments`, `nv_shared_mindmaps`) kèm cột `linked_board_id` và các **Index hiệu năng**.
   - **RLS Policies** bảo vệ dữ liệu riêng tư theo `auth.uid()`, cho phép chia sẻ theo email hoặc `@handle`.
   - **Supabase Realtime** cho 4 bảng workspace (`nexus_boards`, `nexus_groups`, `nexus_nodes`, `nexus_edges`).
   - **Triggers & RPCs**: `nv_toggle_post_like`, `nv_increment_post_clone`, `nv_lookup_share_by_code`, trigger tự cập nhật `comment_count`, và hàm kiểm tra sức khỏe `nv_healthcheck()`.

---

## Phần 2: Cấu hình Authentication trên Supabase

1. Trong Supabase Dashboard, vào **Authentication → URL Configuration**:
   - **Site URL**: nhập domain chính khi chạy thật (ví dụ `https://nodeverse.yourdomain.com` hoặc `http://localhost:5173` khi dev).
   - **Redirect URLs**: thêm đầy đủ các URL sẽ sử dụng:
     - `http://localhost:5173/**` (Web dev)
     - `https://<domain-vercel-cua-ban>/**` (Production Web)
     - `tauri://localhost/**` hoặc `http://tauri.localhost/**` (nếu dùng Tauri)
2. Vào **Authentication → Sign In / Providers → Email**:
   - Mặc định Supabase bật **Confirm email**. Nếu muốn người dùng đăng ký và đăng nhập dùng ngay khi thử nghiệm nội bộ, bạn có thể tạm tắt **Confirm email** (khi đưa ra công chúng nên bật lại và cấu hình SMTP riêng để tránh giới hạn email mặc định của Supabase).

---

## Phần 3: Hai cách liên kết NodeVerse với Database

### Cách A: Nhập trực tiếp trong giao diện ứng dụng (Nhanh, phù hợp dùng cá nhân / tự host)
1. Mở NodeVerse → nhấn nút **Đồng bộ / Local** trên TopBar (hoặc trong Sidebar).
2. Chọn tab **Supabase**.
3. Dán **Supabase URL** và **Supabase Anon Key** vào mục **1. Cấu hình Supabase Project** → nhấn **Lưu cấu hình**.
4. Nhấn nút **Kiểm tra kết nối & Schema** để xác minh:
   - Kết nối tới Supabase Server & độ trễ (`ms`)
   - Trạng thái **Schema v2 đầy đủ (8 bảng + linked_board_id + RPC)**
5. Xuống mục **2. Tài khoản đồng bộ** (hoặc mở **Tài khoản** trên TopBar) để **Đăng ký / Đăng nhập**. Sau khi đăng nhập, dữ liệu từ IndexedDB sẽ tự động đồng bộ 2 chiều và nhận cập nhật Realtime.
   - Nếu cần kéo lại toàn bộ dữ liệu từ đầu (bỏ qua mốc đồng bộ cũ), nhấn nút **Đồng bộ lại toàn bộ (Full Resync)**.

### Cách B: Cấu hình sẵn bằng biến môi trường cho Production (Khuyến nghị khi phát hành cho nhiều người dùng)
Khi đặt biến môi trường `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` lúc build, **mọi người dùng truy cập trang web/app đều tự động liên kết tới Database của bạn** mà không phải tự nhập URL/Key thủ công.

1. **Khi phát triển hoặc build local (`.env`):**
   Sao chép [`.env.example`](../.env.example) thành `.env` (file `.env` đã nằm trong `.gitignore`, không commit lên Git):
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
2. **Khi triển khai lên Vercel:**
   - Vào **Vercel Dashboard → Project Settings → Environment Variables**.
   - Thêm `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` (chọn cả Production, Preview, Development).
   - Thực hiện **Redeploy** để Vite nhúng biến môi trường vào bản build tĩnh `dist/`.

---

## Phần 4: Kết nối thêm Google Drive / OneDrive / Dropbox / WPS Drive (Tùy chọn)

1. Vào **Đồng bộ Cloud**, chọn nhà cung cấp mong muốn.
2. Chép **Redirect URI** hiển thị sẵn trong modal (dạng `https://domain-cua-ban/oauth-callback.html` hoặc origin hiện tại) và khai báo vào trang quản lý OAuth App của Google Cloud Console / Microsoft Entra ID / Dropbox App Console / WPS Open Platform.
3. Nhập **Client ID / App ID** vào modal (hoặc đặt sẵn trong `.env` qua `VITE_GOOGLE_CLIENT_ID`, `VITE_ONEDRIVE_CLIENT_ID`, `VITE_DROPBOX_CLIENT_ID`, `VITE_WPS_APP_ID`) và nhấn **Kết nối**.

---

## Phần 5: Đóng gói & Chạy Production trên các nền tảng

```powershell
# 1. Kiểm tra toàn bộ TypeScript, Unit Tests và Build Web
npm run typecheck; if ($LASTEXITCODE -eq 0) { npm test }; if ($LASTEXITCODE -eq 0) { npm run build }

# 2. Chạy xem trước bản Production Web
npm run preview

# 3. Build Windows Desktop (Tauri v2)
npm run tauri:build

# 4. Đồng bộ & mở Android Studio (Capacitor)
npm run cap:sync
npm run cap:open:android
```

---

## Xử lý sự cố thường gặp

| Triệu chứng | Nguyên nhân phổ biến | Cách khắc phục |
| :--- | :--- | :--- |
| Chẩn đoán báo **Schema cũ (v1)** hoặc **Thiếu bảng** | Chưa chạy [`supabase/schema.sql`](../supabase/schema.sql) hoặc đang dùng bản SQL cũ | Nhấn **Chép Schema SQL** trong modal, chạy lại toàn bộ trong Supabase SQL Editor rồi bấm **Kiểm tra kết nối & Schema** |
| Đăng ký xong nhưng không đăng nhập được (`Email not confirmed`) | Supabase đang bật xác nhận email và email chưa bấm link kích hoạt | Kiểm tra hộp thư (kể cả Spam) hoặc tắt **Confirm email** trong *Authentication → Providers → Email* |
| Lỗi `401 / 403` hoặc `row-level security policy` khi đồng bộ | Phiên đăng nhập hết hạn hoặc chưa đăng nhập tài khoản Supabase | Đăng xuất rồi đăng nhập lại; kiểm tra `anon` key đúng loại `anon public` chứ không phải `service_role` |
| Một thiết bị cũ bị thiếu dữ liệu mới | Mốc đồng bộ tăng dần (`sync_cursor`) bị lệch | Nhấn **Đồng bộ lại toàn bộ (Full Resync)** trong tab Supabase của SyncModal |
| Không nhận cập nhật tức thì giữa 2 tab/thiết bị | Bảng chưa nằm trong `supabase_realtime` publication | Chạy lại [`supabase/schema.sql`](../supabase/schema.sql) để tự động thêm 4 bảng vào `supabase_realtime` |
