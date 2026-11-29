# F-212: Public / Unpublish tuần (Epic 3.6–3.8)

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-210, F-105 |
| Module | web |

## Mục tiêu

Tuần draft ẩn với User; Mod/Admin Public/Unpublish; ghi audit stub trên sheet.

## Phạm vi

### In scope

- `publishStatus`: `draft` \| `published` (per active week + `weeks[startDate]`)
- User/member mask draft → lưới trống + banner
- Mod/Admin Public / Unpublish toolbar + banner nháp
- `auditLog[]` trên sheet (`publish` / `unpublish`)

### Out of scope

- Full audit tab Sheet (Epic 5)
- Email/push notify

## Ràng buộc nghiệp vụ

| ID | Điều kiện | Kết quả |
|----|-----------|---------|
| BR-212-01 | Sheet cũ không có status | Coi như `published` |
| BR-212-02 | Tuần mới / openWeek fresh | `draft` |
| BR-212-03 | User + draft | Không thấy nội dung draft |
| BR-212-04 | Mod/Admin (kể cả actor `kind=admin` local/staff) Publish | `published`; User thấy; nút **Công bố** trên thanh công cụ tuần (cùng hàng) |
| BR-212-05 | Mod Unpublish | `draft`; User mất bản chốt; nút **Thu hồi** trên thanh công cụ |
| BR-212-06 | Publish/Unpublish | Append `auditLog` |
| BR-212-07 | `canManageWeekPublish` | Khớp `canViewWeekDraft` — không chỉ dựa `user.role` Admin/Mod |
| BR-212-08 | Sheet backend (F-304) | `publishStatus` (+ per-week + audit stub) ghi `publish_meta` trên tab `LichTuan`; pull khôi phục — User máy khác hết mask sau Công bố |
| BR-212-09 | Pull merge | `publishStatus` ưu tiên remote Sheet (không giữ draft local khi remote đã published) |
| BR-212-10 | UI Mod/Admin | Nút Công bố/Thu hồi chỉ trên **toolbar tuần**; bấm → `ConfirmDialog` (AlertDialog) xác nhận rồi mới đổi status. Không banner CTA riêng cho Mod. User draft vẫn banner “chưa công bố”. |

## Test cases

| ID | Mô tả | Kỳ vọng |
|----|-------|---------|
| TC-F212-01 | Legacy | published |
| TC-F212-02 | Mask User vs Mod | User masked |
| TC-F212-03 | Publish/Unpublish | status + audit |
| TC-F212-04 | actor admin + role rỗng | `canManageWeekPublish` true → hiện nút Publish |
| TC-F212-05 | export/import `publish_meta` | round-trip `publishStatus` + `weekPublish` |
| TC-F212-06 | merge pull | remote published đè local draft |
| TC-F212-07 | UI | Công bố/Thu hồi trên SheetToolbar; ConfirmDialog trước khi đổi status |
