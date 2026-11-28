# F-218: Sửa phạm vi nghỉ / dạy nhiều ngày

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-214 |
| Module | web |

## Mục tiêu

Khi sửa một ngày thuộc đăng ký nghỉ (hoặc dạy) nhiều ngày / định kỳ, hỏi phạm vi giống hộp thoại xóa — không ghi đè toàn bộ series mặc định.

## Phạm vi

### In scope

- Dialog «Sửa ngày nghỉ định kỳ / nghỉ dài hạn» (và tương tự dạy): one / following / all
- Logic `leaveSeriesEdit` trong `leaveRepeat.js`
- Áp dụng Lịch nghỉ + Lịch dạy (`DayCalendar`)

### Out of scope

- Đổi UI sang shadcn AlertDialog (giữ pattern series-remove hiện có)
- Merge server-side leave-only

## Ràng buộc nghiệp vụ

| ID | Điều kiện | Kết quả mong đợi |
|----|-----------|------------------|
| BR-218-01 | Entry 1 ngày | Lưu thẳng, không hỏi phạm vi |
| BR-218-02 | Series + chọn «Ngày này» | Gốc loại ngày (exdates / cắt); tạo entry 1 ngày với nội dung sửa |
| BR-218-03 | Series + «Ngày này và tiếp theo» | Gốc cắt trước ngày; tạo entry mới từ ngày đó |
| BR-218-04 | Series + «Tất cả» | Cập nhật cùng id toàn series |

## Test cases

| ID | Mô tả | Kỳ vọng |
|----|-------|---------|
| TC-F218-01 | `seriesLeave` khoảng nhiều ngày | true |
| TC-F218-02 | scope `one` | keep + created 1 ngày |
| TC-F218-03 | scope `following` | keep.to trước ngày; created từ ngày đó |
| TC-F218-04 | scope `all` | cùng id, không created |

## Definition of Done

- [x] design / implementation-plan
- [x] UI + logic
- [x] `npm run sdd:check`
