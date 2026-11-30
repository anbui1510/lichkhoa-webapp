# IT: Cài bridge Apps Script **một lần** (mọi khoa dùng chung)

Bridge = URL Web App đọc/ghi Google Sheet khi user đăng nhập Google trên web. **100 khoa = 100 file Sheet**, **1 URL bridge**.

Thời gian ước lượng: **15–20 phút** (lần đầu).

---

## Chuẩn bị

- Gmail IT (vd. `lichkhoa.it@benhvien.vn`) — sẽ là chủ deploy và **nhận quyền Editor** mọi file Sheet khoa.
- Google Cloud project đã có **OAuth Client ID Web** (cùng project dùng cho `VITE_GOOGLE_CLIENT_ID` trên Cloudflare), vd. project `lichkhoawebapp`.
- File code: [`google-apps-script/Code.gs`](../google-apps-script/Code.gs) trong repo (copy toàn bộ).

---

## Bước 1 — Tạo project Apps Script (độc lập)

1. Mở [https://script.google.com](https://script.google.com) (đăng nhập Gmail IT).
2. **Dự án mới** (New project).
3. Đặt tên: `lichkhoa-sheet-bridge` (tuỳ ý).

**Không** bắt buộc mở *Extensions → Apps Script* trong từng file Sheet.

---

## Bước 2 — Dán code

1. Xóa nội dung mặc định trong `Code.gs`.
2. Mở trên GitHub:  
   `https://github.com/anbui1510/lichkhoa-webapp/blob/main/google-apps-script/Code.gs`  
   → **Raw** → chọn hết → Copy.
3. Dán vào editor Apps Script → **Ctrl+S** (Lưu).

### Bước 2b — File manifest (bắt buộc, tránh lỗi UrlFetchApp)

Bridge gọi `UrlFetchApp.fetch` (xác thực Google token) → cần scope `script.external_request`.

1. Trong editor Apps Script: **+** → **Tập lệnh** đổi tên file thành **`appsscript`** (hoặc mở **Cài đặt dự án** → bật **Hiển thị tệp appsscript.json trong trình chỉnh sửa**).
2. Copy toàn bộ [`google-apps-script/appsscript.json`](../google-apps-script/appsscript.json) từ repo (có mảng `oauthScopes`).
3. **Lưu**.

Sau bước deploy (bước 5): nếu web báo *«không có quyền UrlFetchApp.fetch … script.external_request»* → đã thiếu bước 2b hoặc cần **ủy quyền lại** (bước 5b).

---

## Bước 3 — Liên kết Google Cloud (quan trọng)

1. Trong Apps Script: **Cài đặt dự án** (biểu tượng bánh răng trái).
2. **Google Cloud Platform (GCP)**  
   - Nếu chưa có: **Thay đổi dự án** → chọn project OAuth (vd. `lichkhoawebapp`).  
   - Nếu báo chưa liên kết: làm theo wizard (dùng **cùng project** với OAuth Web client).
3. Thiếu bước này thường gây lỗi ***API Key không hợp lệ*** trên web.

---

## Bước 4 — (Tuỳ chọn) Script property

1. **Cài đặt dự án** → **Thuộc tính tập lệnh** (Script properties).
2. Thêm:
   - Tên: `GOOGLE_OAUTH_CLIENT_ID`
   - Giá trị: Client ID Web (vd. `....apps.googleusercontent.com`)

Bridge sẽ kiểm tra token Google đúng ứng dụng (`aud`).

---

## Bước 5 — Deploy Web App

1. **Triển khai** → **Triển khai mới** (New deployment).
2. Loại: **Ứng dụng web** (Web app).
3. Cấu hình:
   - **Mô tả:** `bridge v1`
   - **Execute as:** **Tôi** (`Me`) — Gmail IT
   - **Who has access:** **Bất kỳ ai** (`Anyone`) hoặc *Anyone within hospital* nếu Workspace
4. **Triển khai** → **Ủy quyền** (Authorize) lần đầu → chọn tài khoản IT → **Cho phép**.
5. Copy **URL triển khai** dạng:  
   `https://script.google.com/macros/s/AKfycb…/exec`

Giữ URL này — không đổi khi **chỉnh code** (xem bước 7).

### Bước 5c — **Khuyến nghị:** proxy xác thực token (không cần UrlFetchApp / không Chạy authorize)

Lỗi *UrlFetchApp* / *authorizeBridgeAllOnce* lặp lại → dùng cách này:

1. Cloudflare Pages → **Settings → Variables** → thêm **`SHEET_BRIDGE_PROXY_SECRET`** = một chuỗi bí mật dài (Production + Preview). Ví dụ tạo: `openssl rand -hex 24`.
2. Apps Script → **Cài đặt dự án** → **Script properties** → thêm  
   `BRIDGE_PROXY_SECRET` = **cùng chuỗi** với bước 1.
3. Dán `Code.gs` bản repo có `resolveRequestEmail_` → **Deploy → Manage → Edit → New version** (giữ URL `/exec`).
4. Retry Cloudflare (để Pages Function nhận secret).

Sau đó web xác thực Google token trên Cloudflare; Apps Script **không** gọi UrlFetchApp → hết lỗi 5b.

### Bước 5b — Ủy quyền UrlFetchApp (cách cũ — chỉ khi chưa làm 5c)

Web chạy **Execute as: Me** → Gmail deploy phải **tự cấp quyền trong editor**, không chỉ Test users OAuth web.

1. Dán `Code.gs` mới có **`authorizeBridgeAllOnce`** (repo GitHub).
2. Sửa trong hàm ID Sheet khoa (hoặc gọi `authorizeSpreadsheetOnce('1auPm...')`).
3. Chọn **`authorizeBridgeAllOnce`** → **Chạy** → **Cho phép** (phải thấy quyền **Google Sheets** + truy cập URL).
4. **Nhật ký:** `HTTP 400` + `opened: …` — không còn lỗi *UrlFetchApp* / *openById*.
5. File Sheet phải **share Editor** cho Gmail deploy (Execute as: Me).
6. **Triển khai** → ✏️ → **Phiên bản mới** → Triển khai.

Đã chạy `authorizeBridgeOnce` mà web báo *SpreadsheetApp.openById* → chỉ cần chạy thêm bước 2–3 với **`authorizeSpreadsheetOnce`** hoặc **`authorizeBridgeAllOnce`**.

Nếu vẫn lỗi: **Cài đặt dự án** → bật **Hiển thị appsscript.json** → kiểm tra có `script.external_request` trong `oauthScopes`.

**Script độc lập:** không dùng `spreadsheets.currentonly` (chỉ cho script gắn trong 1 file). Dùng đúng `appsscript.json` repo — **xóa** `currentonly` nếu có.

**Sau khi sửa manifest / cấp quyền Sheets:** chỉ cần **Apps Script → Phiên bản mới** (Web). **Không** cần Redeploy Cloudflare (trừ khi đổi URL `/exec`).

#### Không cần «Cho phép» lại mỗi lần đăng nhập / mỗi khoa

| Việc hàng ngày | Có phải chạy lại `authorizeBridgeAllOnce`? |
|----------------|--------------------------------------------|
| User/Admin đăng nhập Google trên web | **Không** |
| Thêm khoa mới / share Sheet mới cho Gmail IT | **Không** (chỉ share Editor) |
| Cập nhật `Code.gs` → **New version** cùng deployment | **Không** (giữ `appsscript.json` + cùng URL `/exec`) |
| User hết token GIS (~1 giờ) → «Invalid Value» | **Không** — chỉ **đăng xuất → đăng nhập lại** trên web |
| Xóa / tạo **deployment Web App mới** (URL `/exec` đổi) | **Có** — ủy quyền lại + cập nhật Cloudflare |
| Xóa / tạo **project Apps Script mới** | **Có** |
| Sửa / xóa `oauthScopes` trong `appsscript.json` | **Có** |
| Thu hồi quyền app trong [myaccount.google.com/permissions](https://myaccount.google.com/permissions) | **Có** |

**Vì sao hay phải xác minh lại «đâu chục lần»:** mỗi lần dán code vào **project mới**, hoặc **Triển khai mới** (tạo deployment khác) thay vì **Manage → Edit → New version**, hoặc mất file `appsscript.json` (không còn `script.external_request`) → Google coi như script chưa được cấp UrlFetchApp → web báo lại lỗi 5b.

**Cách giữ bền:** một project `lichkhoa-sheet-bridge` cố định + một URL `/exec` cố định trên Cloudflare; khi sửa bridge chỉ **New version**; **không** xóa deployment / không tạo project mới trừ khi cố ý đổi URL.

| Lỗi web | Việc |
|---------|------|
| UrlFetchApp / `external_request` | **Ưu tiên mục 5c** (proxy secret). Hoặc chạy `authorizeBridgeOnce` (5b) |
| `SpreadsheetApp.openById` / *Required permissions: spreadsheets* | **Chỉ** chạy `authorizeSpreadsheetOnce` (hoặc `authorizeBridgeAllOnce`) → Cho phép → **New version**. Share Sheet **Editor** cho Gmail deploy. Proxy secret **không** thay bước này |
| Vẫn lỗi sau bước trên | **Xóa** deployment Web → tạo deployment **mới** → cập nhật `VITE_SHEET_BRIDGE_URL` nếu URL đổi → Retry Cloudflare |

---

## Bước 6 — Kiểm tra nhanh

Mở tab trình duyệt (đã đăng nhập Google IT):

```
https://script.google.com/macros/s/YOUR_ID/exec
```

Kỳ vọng JSON:

```json
{"ok":true,"service":"lichkhoa-sheet-bridge"}
```

---

## Bước 7 — Gắn lên Cloudflare (một lần)

1. Cloudflare Pages → project `lichkhoa-webapp` → **Settings** → **Variables**.
2. `VITE_SHEET_BRIDGE_URL` = URL `/exec` ở bước 5 (dùng cả build SPA **và** Pages Function `POST /api/sheet-bridge`).
3. Đã có: `VITE_DATA_BACKEND=sheet`, `VITE_GOOGLE_CLIENT_ID=...`
4. **Retry deployment** (build lại) — sau khi `functions/api/sheet-bridge.js` đã có trên branch deploy.
5. Kiểm tra trên app: Network tab thấy `POST /api/sheet-bridge` (không bắt buộc gọi thẳng `script.google.com` từ browser).

---

## Bước 8 — Cho từng khoa (admin khoa, không code)

Gửi admin khoa checklist [SETUP-KHOA-MOI.md](./SETUP-KHOA-MOI.md):

1. Tạo/copy **một** Spreadsheet lịch khoa.
2. **Chia sẻ** file cho **Gmail IT** (bước 5 — người deploy) quyền **Biên tập viên**.
3. Web app → Google login → **Lưu kết nối sổ** (dán link Sheet).
4. Tab **NhanSu**: `loginEmail` = Gmail từng người.

IT **không** deploy lại bridge khi thêm khoa mới — chỉ cần Sheet được share Editor cho Gmail deploy.

---

## Cập nhật `Code.gs` sau này

1. Sửa code trong Apps Script (hoặc dán bản mới từ GitHub).
2. **Triển khai** → **Quản lý triển khai** → biểu tượng **bút** ở deployment Web app.
3. **Version: New version** → **Triển khai**.

**Không** đổi URL `/exec` trên Cloudflare.

---

## Xử lý lỗi thường gặp

| Triệu chứng | Cách xử lý |
|-------------|------------|
| Web: *API Key không hợp lệ* | Bước 3 GCP + dán `Code.gs` mới + New version deploy |
| *UrlFetchApp.fetch … script.external_request* (lặp lại sau khi đã Cho phép) | Thường do **deployment/project mới** hoặc mất `appsscript.json`. Giữ 1 project + New version (xem bảng 5b). Chỉ khi đó mới chạy lại `authorizeBridgeAllOnce` → New version |
| *Email chưa có trong NhanSu* | Thêm `loginEmail` trên tab NhanSu (Quản lý BS hoặc Sheet). Nếu vừa điền trên Sheet mà bị xóa lại: deploy `Code.gs` mới (preserve loginEmail) + cài trigger `onEdit`; trên app dùng ô **Gmail đăng nhập app**. |
| *loginEmail trên Sheet tự xóa sau vài giây* | App đang mở push bản local trống đè Sheet. Cập nhật bridge BR-304-19; hoặc gán Gmail trong **Quản lý BS** thay vì chỉ sửa Sheet. |
| *Exception: You do not have permission* | Bỏ `spreadsheets.currentonly` trong `appsscript.json` → `authorizeBridgeAllOnce` → New version deploy; share Sheet **Editor** cho Gmail deploy |
| Chỉ còn ***Invalid Value*** | Không phải Cloudflare. (1) **Đăng xuất** web → **đăng nhập lại Google** (token GIS ~1h). (2) `VITE_GOOGLE_CLIENT_ID` trùng OAuth Web + Script property `GOOGLE_OAUTH_CLIENT_ID` **đủ** `….apps.googleusercontent.com`. (3) `VITE_DEFAULT_SPREADSHEET_ID` **đủ** 44 ký tự (vd. `…LZ1Lc`, không cắt mất `1Lc`). (4) Dán `Code.gs` mới → New version deploy |
| ***Không có quyền sửa tab NhanSu*** | Bridge cũ coi `accessRole` trống là nhân viên. Cập nhật `Code.gs` (New version) **hoặc** trên Sheet: cột `loginEmail` = Gmail đăng nhập, `accessRole` = `admin`. Sửa typo `anbui150` → `anbui1510` nếu cần. |
| **NhanSu/Task trên Sheet bị xóa trắng** | Web đã push cache trống lên Sheet. **Khôi phục:** mở Google Sheet → **Tệp → Lịch sử phiên bản** (Version history) → chọn bản trước khi đăng nhập app. Deploy `Code.gs` + build FE mới (BR-304-13) trước khi dùng lại. |
| **Lịch tháng bị sửa nhầm / cần rollback nhẹ** | Trong app (Mod/Admin): tab Lịch tháng → **Nhật ký** → chọn snapshot gần đây → **Khôi phục** (F-219). |
| **Lịch tháng / tab hỏng nặng** | Vẫn dùng Google Sheet → **Tệp → Lịch sử phiên bản** — snapshot trong app không thay thế Version history đầy đủ. |
| Google login *origin_mismatch* | OAuth origins thêm `https://lichkhoa-webapp.pages.dev` |

---

## Tóm tắt

```
1 bridge URL  +  1 web URL  +  N file Sheet (N khoa)
     ↑ IT 1 lần              ↑ admin / khoa: share + lưu link
```