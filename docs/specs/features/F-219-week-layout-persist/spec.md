# F-219: Persist layout lưới tuần (cột / format / merge)

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-213, F-304 |
| Module | web |

## Mục tiêu

Độ rộng cột lịch tuần, format toolbar (`cellStyles`), merge ô tuần, và độ rộng cột lịch tháng sống sót sau F5 / deploy / ẩn danh — persist lên Google Sheet tab `LichTuan` giống `room_meta`.

## Phạm vi

### In scope

- Export/import `layout_meta` trên `LichTuan`: `weekColWidths`, `weekRowHeights`, `weekMerges`, `cellStyles`, `monthColWidths`
- Kéo cột tuần → ghi sheet + `markWeekGridEdit`
- Format toolbar / merge tuần → đã có trên sheet; bổ sung SoT Sheet qua `layout_meta`
- Kéo cột tháng → `monthColWidths` + `markMonthLayoutEdit`
- Hàng nhãn «Lịch chuyên môn»: chiều cao cố định ~½ hàng dữ liệu (~16px)

### Out of scope

- Persist zoom %
- Persist freeze rows/cols (đã có `freeze` trên sheet_meta nếu có)
- Toolbar Sheets P1/P2 mới

## Ràng buộc nghiệp vụ

| ID | Điều kiện | Kết quả mong đợi |
|----|-----------|------------------|
| BR-219-01 | User kéo rộng/hẹp cột lịch tuần | `weekColWidths` lưu sheet + `layout_meta` trên LichTuan |
| BR-219-02 | F5 / deploy / ẩn danh sau khi đã push | Nạp lại `weekColWidths` từ Sheet — không về mặc định |
| BR-219-03 | Format đậm/màu/… trên ô tuần hoặc tháng | `cellStyles` trong `layout_meta`; F5 không mất sau push |
| BR-219-04 | Merge ô tuần (context menu) | `weekMerges` trong `layout_meta` |
| BR-219-05 | Kéo cột lịch tháng | `monthColWidths` (map key→px) trong `layout_meta` |
| BR-219-06 | Hàng «Lịch chuyên môn» | Cao cố định ~16px (~½ hàng BS); không phình theo text wrap |

## Test cases

| ID | Mô tả | Input | Kỳ vọng |
|----|-------|-------|---------|
| TC-F219-01 | `layout_meta` round-trip | sheet có weekColWidths + cellStyles + weekMerges | import khớp |
| TC-F219-02 | `layout_meta` monthColWidths | map cột tháng | import khớp |
| TC-F219-03 | Manual smoke kéo cột + format | kéo + đậm rồi F5 (sau push) | giữ layout |

## Tiêu chí hoàn thành (Definition of Done)

- [x] `design.md` và `implementation-plan.md` đã cập nhật
- [x] Code + TC-F219-01/02 pass
- [x] Không phá F-304 room_meta / cath_meta
