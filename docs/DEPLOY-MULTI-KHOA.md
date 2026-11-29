# Deploy nhiều khoa (F-305)

**Một Google Sheet / khoa** (F-304). Nhân viên **cùng URL của khoa** — không dán link Sheet từng người.

Sheet + bridge: [DEPLOY-GOOGLE-SHEETS.md](./DEPLOY-GOOGLE-SHEETS.md) · Cloudflare: [DEPLOY-CLOUDFLARE-PAGES.md](./DEPLOY-CLOUDFLARE-PAGES.md).

## Chế độ 0c — Một URL + catalog Sheet + discover theo email (**F-306**, nhiều khoa)

| Ai | Việc |
|----|------|
| **IT** | Thêm **một** env `VITE_HOSPITAL_CATALOG_SHEET_ID` = file danh mục; tab **`KhoaCatalog`** (`slug`, `label`, `spreadsheetId`, `active`); bridge Editor trên catalog + mỗi file khoa; deploy `Code.gs` mới |
| **Admin khoa mới** | Thêm **một dòng** trên tab `KhoaCatalog` — không sửa Cloudflare |
| **NV / admin liên khoa** | Một URL → **Đăng nhập Google** → chọn khoa (hoặc tự vào nếu chỉ một khoa) |

Không `VITE_TENANT_REGISTRY` hàng trăm dòng. Chi tiết: [features/F-306-hospital-catalog-discovery/spec.md](./specs/features/F-306-hospital-catalog-discovery/spec.md).

## Chế độ 0 — Một Cloudflare project, nhiều khoa (**khuyến nghị**)

1. **Một** Pages app, env tối thiểu: [templates/cloudflare-env-minimal.example.env](./templates/cloudflare-env-minimal.example.env).
2. Mỗi khoa: cùng URL (hoặc custom domain chung) → admin **Lưu kết nối sổ** một lần → **Sao chép link vào lịch khoa** gửi NV (`?sheet=spreadsheetId`).
3. Không cần `VITE_TENANT_LABEL` / `VITE_DEFAULT_SPREADSHEET_ID` / `VITE_TENANT_REGISTRY` trên Cloudflare.
4. NV liên khoa: mở link từng khoa **một lần** trên cùng trình duyệt → app nhớ sổ (localStorage) và hiện **dropdown đổi khoa** (không cần IT gom 100 ID).

### Chế độ 0b — Một URL, dropdown nhiều khoa (nhân viên liên khoa)

1. Env: [templates/cloudflare-env-hospital-registry.example.env](./templates/cloudflare-env-hospital-registry.example.env) — `VITE_TENANT_REGISTRY` (mỗi khoa một `spreadsheetId`).
2. Nhân viên A: **NhanSu** Tim mạch `accessRole=admin`; **NhanSu** Tiêu hóa `accessRole=member` (cùng `loginEmail`).
3. Trên app: dropdown **Khoa** → đổi sổ → pull Sheet → quyền theo NhanSu file đó (BR-305-10).

## Chế độ A — Một Cloudflare Pages project / khoa (tuỳ chọn pilot)

1. Tạo project Pages tên **`{slug}-lichkhoa-webapp`** → URL `https://{slug}-lichkhoa-webapp.pages.dev`.
2. Cùng repo Git `main`, build `npm run build`, output `dist`.
3. **Production env** — tối thiểu giống Chế độ 0; có thể **thêm** (tuỳ chọn) `VITE_TENANT_LABEL`, `VITE_DEFAULT_SPREADSHEET_ID` để URL mở sẵn đúng khoa — mẫu: [templates/cloudflare-env-khoa.example.env](./templates/cloudflare-env-khoa.example.env).

4. Cấp TK + NV **một URL** duy nhất của khoa.
5. TK: Google login → kết nối sổ (nếu chưa env Sheet) → **Thiết lập khoa** (Sheet NhanSu trống) → **Quản lý BS** (`loginEmail` Gmail từng NV) → lịch. App mới: 0 nhân sự + task mẫu chung; import JSON vẫn bootstrap lên Sheet được.

## Chế độ B — Một build, nhiều custom domain

Set `VITE_TENANT_REGISTRY` (JSON):

```json
[
  {
    "slug": "timmach",
    "label": "Khoa Tim mạch",
    "spreadsheetId": "1ABC…",
    "departments": [{ "id": "dept_tim_mach", "name": "Tim mạch" }]
  }
]
```

Hostname slug (vd. `timmach.benhvien.vn`) khớp entry `slug`.

## Nhân viên

- Cùng URL khoa → **Đăng nhập Google**.
- Email khớp cột **`loginEmail`** trên tab **NhanSu**.
- Có **`deptId`** → app tự chọn khoa/phòng (ẩn dropdown header).

## Admin

- **Tài khoản → Tùy chọn → Sổ lịch Google Sheet** — đổi file lưu trữ (F-304).
- **Quản lý BS** — gán khoa/phòng + `loginEmail`.

## Free tier

- Nhiều project Pages: theo dõi quota **builds/tháng**.
- (Tuỳ chọn F-303) Một API + một Supabase dùng chung nhiều URL Pages (CORS + Google OAuth origins — xem checklist dưới).

---

## &lt; 20 khoa — checklist nhà cung cấp

Ưu tiên **Chế độ 0** (một URL). Chỉ dùng **Chế độ A** lặp khi cần URL riêng từng khoa trên free tier.

### A. Làm một lần (dùng chung)

| Việc | Chi tiết |
|------|----------|
| Git / Cloudflare | Repo `main`; **không** tạo branch theo khoa |
| API + Supabase (F-303, tùy chọn) | `VITE_API_BASE` = URL API public của bạn (không còn blueprint Render trong repo) |
| CORS API | Set `CLIENT_ORIGIN_SUFFIX=-lichkhoa-webapp.pages.dev` trên host API (xem [DEPLOY-SUPABASE.md](./DEPLOY-SUPABASE.md)). Tuỳ chọn `CLIENT_ORIGINS` cho origin lẻ (vd. custom domain). Redeploy API. |
| Google OAuth (Web) | **Một** Client ID; thêm dần **Authorized JavaScript origins** (đủ cho &lt; 20 URL `https://{slug}-lichkhoa-webapp.pages.dev` + URL Tim cũ nếu giữ) |
| Apps Script bridge | **Có thể một Web App URL chung** nếu cùng tài khoản deploy và script truy cập được mọi Sheet khoa; mỗi khoa vẫn **một file Sheet** + (khuyến nghị) copy `Code.gs` trong file đó |

### B. Mỗi khoa (lặp)

1. Google Sheet mới → Apps Script → `google-apps-script/Code.gs` → Deploy Web app.
2. Cloudflare Pages: project **`{slug}-lichkhoa-webapp`**, branch `main`, build `npm run build`, `dist`.
3. Production env — mẫu copy: [templates/cloudflare-env-khoa.example.env](./templates/cloudflare-env-khoa.example.env).
4. Google OAuth: thêm `https://{slug}-lichkhoa-webapp.pages.dev`.
5. Giao admin **một URL** production.

**Pilot khoa 2 (Nhiễm):** [PILOT-NHIEM-KHOA.md](./PILOT-NHIEM-KHOA.md).

### C. Giới hạn free cần theo dõi

| Dịch vụ | Ghi chú |
|---------|---------|
| **Cloudflare Pages** | ~20 project → mỗi push `main` có thể trigger ~20 build; theo dõi **builds/tháng** trên một tài khoản |
| **API free tier** | Có thể sleep / cold start nếu còn dùng F-303 |
| **Apps Script** | Quota theo tài khoản deploy; &lt; 20 khoa pilot thường ổn nếu không poll cực dày |

### Quy ước URL / slug

- Khoa mới: `https://{slug}-lichkhoa-webapp.pages.dev`, slug ASCII (`timmach`, `nhiem`).
- Tim mạch có thể giữ `https://lichkhoa-webapp.pages.dev`; CORS suffix vẫn cho phép hostname đó.
