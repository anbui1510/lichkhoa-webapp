# Design — F-211: Room chính/phụ + Auto

## Tổng quan

`roomTable`: cột = bác sĩ tuần; hàng 1 = shortName; hàng 2 = **BP chính**; hàng 3 = **BP hỗ trợ**. `placeWards`: gate task BP → lượt 1 đổ **theo từng cột** BP chính (độc lập) → lượt 2 BP hỗ trợ nếu phòng chưa ai nhận; cảnh báo gộp; HV/Hỗ trợ đổ bình thường nhưng không warn. RT mặc định không khóa BP.

## Thành phần

| Layer | File | Trách nhiệm |
|-------|------|-------------|
| Logic | `src/logic/roomDuty.js` | Parse/migrate/warnings + `liveRoomShortageMessages` |
| Engine | `src/logic/schedulerEngine.js` | `placeWards` FR5; khóa BP theo token ô + tên trên hàng tháng/TT |
| Filter | `src/logic/falseWarnings.js` | OQ-1 subset |
| Alerts | `src/logic/warningResolve.js` | `Thiếu BP {phòng}` theo từng buổi `(Sáng, Chiều)` |
| UI | `RoomSheet.jsx`, `SheetView.jsx` | Setup chính/phụ; hàng cảnh báo live |
| App | `App.jsx` | Auto + merge warnings |

## Mô hình dữ liệu

```json
{
  "labels": ["BS", "", ""],
  "matrix": [["An", "Bình"], ["P1", ""], ["", "P2"]],
  "colWidths": [120, 120],
  "rowHeights": [32, 32, 32]
}
```

Shape cũ (Tên bệnh phòng / BS chính / BS hỗ trợ) migrate → doctor-first khi `roomTableOf`.

Staff tuần: `applyWeekStaffToDoctorRow` đổ `shortName` lên hàng đầu; giữ tên phòng hàng 2–3 theo cột khớp.

## Google Sheet (F-304)

`exportWeekRows` / `importWeekRows` ghi `recordType: room_meta` trên tab **LichTuan** (cột `value` = JSON `labels` + `matrix` + kích thước). Pull/push giữ cùng `sheetId` với lưới tuần.
