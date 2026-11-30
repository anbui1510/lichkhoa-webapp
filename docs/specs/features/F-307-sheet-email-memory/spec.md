# F-307: Nhớ sổ Google Sheet theo email (máy mới)

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-304, F-102 |
| Module | web + Apps Script |

## Mục tiêu

Đăng nhập Google trên **máy/trình duyệt mới** không bắt điền lại link Sheet nếu email đó đã từng sync thành công với sổ trên bridge (máy cũ).

## Phạm vi

### In scope

- Bridge lưu map `email → spreadsheetId[]` trong Script Properties khi getProfile/pull/push/bootstrap thành công
- Action `resolveMySheets` (chỉ `idToken`) → danh sách sổ còn quyền NhanSu
- FE: sau login, chưa có localStorage/`?sheet=`/catalog → gọi resolve → 0/1/nhiều khoa
- Banner «chưa biết sổ» chỉ sau khi lookup xong và rỗng

### Out of scope

- Thay thế F-306 catalog (catalog vẫn ưu tiên khi có `VITE_HOSPITAL_CATALOG_SHEET_ID`)
- Đồng bộ map giữa nhiều project Apps Script khác nhau

## API bridge

| action | Body | Response |
|--------|------|----------|
| `resolveMySheets` | `{ idToken }` | `{ email, khoas[] }` — cùng shape F-306 (`slug`, `label`, `spreadsheetId`, `actorKind`) |

## Ràng buộc

| ID | Điều kiện | Kết quả |
|----|-----------|---------|
| BR-307-01 | getProfile/pull/push/bootstrap OK với email ∈ NhanSu (hoặc bootstrap) | Ghi nhớ `spreadsheetId` cho email |
| BR-307-02 | Login máy mới, chưa `?sheet=` / localStorage, không catalog | Gọi `resolveMySheets` |
| BR-307-03 | resolve = 1 khoa | Tự `setSpreadsheetConnection` + pull |
| BR-307-04 | resolve ≥ 2 | Dialog chọn khoa |
| BR-307-05 | resolve = 0 | Banner lưu sổ / `?sheet=` (không còn hiểu nhầm «mỗi lần login») |
| BR-307-06 | Sheet trong map nhưng email không còn NhanSu / mất quyền | Bỏ khỏi map khi resolve |

## Test cases

| ID | Mô tả | Kỳ vọng |
|----|-------|---------|
| TC-F307-01 | `pickRememberedSheetsAction` 1 khoa | `auto` |
| TC-F307-02 | ≥2 khoa | `pick` |
| TC-F307-03 | 0 khoa | `empty` |
| TC-F307-04 | đã có local sheet | `skip` |

## Definition of Done

- [x] Spec / design / plan
- [x] Code.gs + FE + tests
- [x] IT redeploy Apps Script (New version) — bắt buộc để map hoạt động
