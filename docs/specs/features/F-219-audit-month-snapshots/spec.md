# F-219: Nhật ký Audit + snapshot khôi phục tháng (Epic 5)

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-215, F-304, F-210, F-301 |
| Module | cả hai |

## Mục tiêu

Admin/Mod xem nhật ký ai–sửa–khi trên lịch tháng; khôi phục snapshot gần đây trong app. Sự cố nặng vẫn dùng Google Sheets Version history.

## Phạm vi

### In scope

- Append-only `auditEvents` (Public/Unpublish/Lock/sửa ô tháng/restore)
- Tab Spreadsheet `Audit` (F-304) + giữ trong store (F-210)
- `monthSnapshots` — tạo khi Public / Khóa / trước Restore; giữ ≤20 bản/tháng
- Tab `MonthSnapshots` (F-304)
- UI Mod/Admin: lọc nhật ký + danh sách snapshot + Confirm khôi phục
- Doc fallback Google Version history

### Out of scope

- OT/CRDT; UI lịch sử per-cell kiểu Sheets
- Clone Google Version history API
- Email/push khi có sửa
- Audit đầy đủ tuần/nghỉ (schema dùng chung, nối sau)

## Ràng buộc nghiệp vụ

| ID | Điều kiện | Kết quả |
|----|-----------|---------|
| BR-219-01 | Public/Unpublish/đổi khóa/sửa ô/restore | Append audit event |
| BR-219-02 | Public hoặc Khóa tháng | Tạo snapshot tháng đó |
| BR-219-03 | Trước Restore | Snapshot `pre_restore` rồi ghi đè lưới |
| BR-219-04 | >20 snapshot / monthKey | Xoá bản cũ nhất |
| BR-219-05 | User thường | Không xem full audit / không restore |
| BR-219-06 | Mod/Admin | Lọc theo thời gian / tháng / actor; restore |

## Test cases

| ID | Mô tả | Kỳ vọng |
|----|-------|---------|
| TC-F219-01 | appendAuditEvent | tăng 1 dòng đúng field |
| TC-F219-02 | filterAuditEvents | lọc monthKey / by |
| TC-F219-03 | createMonthSnapshot | reason + payload |
| TC-F219-04 | rotate >20 | còn ≤20 |
| TC-F219-05 | restoreMonthSnapshot | grid khớp snapshot + audit restore |

## Tiêu chí hoàn thành

- [ ] design + implementation-plan
- [ ] TC-F219-* pass
- [ ] `sdd:check` OK
