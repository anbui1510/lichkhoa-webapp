# Deploy: Lịch khoa + Google Sheet (F-304)

Mỗi **khoa** = **một Google Spreadsheet** (admin giữ file). Web app đọc/ghi qua **một Apps Script Web App** (bridge). Phân quyền tab theo **NhanSu**, không dùng share Drive làm RBAC chính.

## Đọc trước — nhiều khoa có đơn giản không?

**Có.** Chuẩn vận hành:

| Vai trò | Việc | Tần suất |
|---------|------|----------|
| **IT bệnh viện** | Dán `Code.gs` **một lần** vào **một** dự án Apps Script độc lập → deploy Web App → `VITE_SHEET_BRIDGE_URL` + OAuth + Cloudflare | **1 lần** |
| **Admin từng khoa** | Tạo/copy Sheet → **share Editor** cho Gmail deploy bridge → **Lưu link** trên web app | **1 lần / khoa** |
| **Nhân viên** | Cùng URL → Google (email trong **NhanSu**) | 0 cấu hình |

**Admin khoa không dán code.** Checklist ngắn: [SETUP-KHOA-MOI.md](./SETUP-KHOA-MOI.md).

Chỉ khi mỗi khoa tự host bridge riêng (hiếm) mới lặp bước Apps Script — không khuyến nghị.

**Hướng dẫn IT từng bước (dán code 1 lần):** [SETUP-BRIDGE-IT-ONCE.md](./SETUP-BRIDGE-IT-ONCE.md)

## 1. Sheet mẫu

1. Tạo Spreadsheet mới hoặc copy file mẫu (sau khi team publish ID mẫu).
2. Tạo đủ tab: `_meta`, `NhanSu`, `Task`, `LichTuan`, `LichThang`, `LichNghi`, `LichHoc`, `Dashboard`.
3. Dán header hàng 1 theo [design F-304](./specs/features/F-304-google-sheets-backend/design.md).
4. Tab `_meta` (cột A/B): `schemaVersion` = `1`, `activeDeptId`, `deptName`, `deptCode`, `updatedAt`, `customCategories` (JSON nhóm task custom — F-218).
5. **NhanSu** có thể để trống lúc đầu — admin **Thiết lập khoa** trên web app sẽ ghi admin + task mẫu lên Sheet (action `bootstrap` trên bridge). Hoặc điền tay: `loginEmail` = Gmail đăng nhập app, `accessRole` = `admin` | `member`.

Script [`google-apps-script/Code.gs`](../google-apps-script/Code.gs) tự tạo tab thiếu khi gọi lần đầu. **Sau khi cập nhật Code.gs → Deploy → New deployment** (Web app).

F-218: cột Hiển thị trên tab Task tên **`display`** (sau `locksJson`). App ghi cột này khi push Task thành công; nếu Sheet vẫn dừng ở `locksJson` / thiếu task mới → thường do chưa đăng nhập Google (hoặc «xem trước»), `access_tasks` ≠ edit, hoặc bridge Apps Script chưa deploy bản có `applyMetaFromPush_` (ghi `_meta.customCategories`).

NhanSu: cột **`taskDutiesJson`** (cuối header) = ghim ca theo task trên hồ sơ BS; Sheet cũ thiếu cột vẫn import được (`[]`).

## 2. Apps Script — bridge **một lần** (khuyến nghị)

Dùng **dự án Apps Script độc lập** ([script.google.com](https://script.google.com) → **Dự án mới**), không bắt buộc mở **Extensions → Apps Script** trong từng file Sheet.

1. Dán nội dung [`google-apps-script/Code.gs`](../google-apps-script/Code.gs).
2. **Cài đặt dự án** → **Google Cloud Platform** → chọn **cùng project** với OAuth Web client. Thiếu bước này hay gặp banner *API Key không hợp lệ*.
3. **Deploy → New deployment → Web app**
   - Execute as: **Me** (Gmail IT — giữ email này để chia sẻ Sheet)

Nếu app báo *UrlFetchApp.fetch* / *script.external_request*: **không** chỉ mở URL Web App trên trình duyệt — lần đó không cấp UrlFetchApp cho POST. Làm [**SETUP-BRIDGE-IT-ONCE.md**](./SETUP-BRIDGE-IT-ONCE.md) **mục 2b + 5b**: `appsscript.json`, chạy **`authorizeBridgeAllOnce`** trong editor (Gmail deploy) → Cho phép → **New version** deploy (Execute as: **Me**). **Không** cần Cho phép lại mỗi lần user đăng nhập — chỉ khi tạo project/deployment mới hoặc mất `oauthScopes` (bảng mục 5b).
   - Who has access: **Anyone** (hoặc domain bệnh viện)
4. Copy **Web app URL** → Cloudflare `VITE_SHEET_BRIDGE_URL` (mọi khoa dùng chung).
5. (Tuỳ chọn) Script property `GOOGLE_OAUTH_CLIENT_ID` = Client ID Web.
6. Cập nhật code sau này: **Deploy → Manage deployments → Edit → Version: New version** — URL `/exec` giữ nguyên (**không** tạo deployment mới nếu không đổi URL).

**Quyền Sheet:** mỗi file lịch khoa → **Share** cho Gmail bước 3 (Editor). Bridge dùng `SpreadsheetApp.openById` — không cần script gắn trong file.

### 2B. Script gắn từng Sheet (tuỳ chọn, không khuyến nghị)

1. Mở Sheet → **Extensions → Apps Script** → dán `Code.gs` → deploy Web app như trên.
2. Lặp **mỗi khoa** nếu mỗi khoa một URL bridge riêng — phức tạp hơn, tránh khi có thể.

## 3. Google Cloud OAuth (Web)

1. [Google Cloud Console](https://console.cloud.google.com/) → OAuth Client ID **Web**.
2. Authorized JavaScript origins: URL host frontend (vd. `http://localhost:5173`, domain production).
3. Client ID → `GOOGLE_CLIENT_ID` (server) và/hoặc `VITE_GOOGLE_CLIENT_ID` nếu dùng GIS trực tiếp.

Đăng nhập Google trên app gửi **ID token** lên bridge (verify qua Google tokeninfo).

## 4. Frontend

```bash
VITE_DATA_BACKEND=sheet \
VITE_SHEET_BRIDGE_URL=https://script.google.com/macros/s/XXXX/exec \
npm run build
```

Host thư mục `dist/` — khuyến nghị [Cloudflare Pages](./DEPLOY-CLOUDFLARE-PAGES.md) (**Deploy command để trống**). Repo có **Pages Function** `functions/api/sheet-bridge.js`: browser gọi `POST /api/sheet-bridge` (same-origin), Function gọi Apps Script — tránh CORS/`Failed to fetch` từ `script.google.com`. Env `VITE_SHEET_BRIDGE_URL` dùng cả lúc build **và** runtime Function (không cần đổi URL nếu trước đó đúng).

**Không cần** Supabase/Render cho sync lịch. Một project Pages + env tối thiểu ([mẫu](./templates/cloudflare-env-minimal.example.env)); mỗi khoa admin **Lưu kết nối sổ** trong app.

Local Vite: middleware proxy cùng path `/api/sheet-bridge` khi có `VITE_SHEET_BRIDGE_URL` trong `.env`.

## 5. Vận hành khoa

1. Tạo Sheet trống (tab tên đúng) hoặc copy mẫu — **không bắt buộc** điền NhanSu trước.
2. Cấp link web + env `VITE_DEFAULT_SPREADSHEET_ID` (F-305) hoặc `?sheet=<spreadsheetId>`.
3. TK lần đầu: **Đăng nhập Google** → (nếu cần) **Kết nối sổ** → dialog **Thiết lập khoa mới** → ghi admin + dữ liệu app lên Sheet.
4. **Đồng bộ:** sửa trên app → tự push Sheet; sửa trên Sheet → app kéo khi quay lại tab, ~45s, hoặc nút **Đồng bộ** (navbar).
5. Nhân viên: cùng URL → Google login (email phải có `loginEmail` trên NhanSu do admin thêm — ví dụ `anbui1510@gmail.com`).

**Lỗi banner «API Key không hợp lệ»:** bridge Apps Script cũ hoặc chưa link GCP → làm bước 5–7 mục 2; tab **NhanSu** phải có `loginEmail` trùng Gmail đăng nhập.
6. Admin đổi file: **Tài khoản → Sổ lịch Google Sheet → Lưu** (pull Sheet mới).

## 6. Kiểm tra

1. `GET` URL bridge → `{ ok: true, service: "lichkhoa-sheet-bridge" }`
2. Sheet **NhanSu trống** → `getProfile` → `{ bootstrapEligible: true, email }`
3. Sau bootstrap → `getProfile` → `{ actor, email }`; pull/push 200
4. Email không trong NhanSu (sheet đã có nhân sự khác) → 403

## So với F-303

| | F-304 Sheet | F-303 Supabase |
|---|-------------|----------------|
| Env | `VITE_DATA_BACKEND=sheet` | `VITE_DATA_BACKEND=api` |
| Dữ liệu | Tab Sheet khoa | Postgres |
