# Design — F-219: Persist layout lưới tuần

## Tổng quan

Trước F-219: `weekSizeRef` / `widthByKeyRef` chỉ trong memory; `cellStyles` / `weekMerges` trong local store nhưng **không** export LichTuan → F5 cùng trình duyệt còn format, còn độ rộng cột mất; deploy / ẩn danh mất hết.

Sau: một hàng `recordType=layout_meta` trên tab LichTuan (JSON trong cột `value`), song song `room_meta` / `cath_meta`.

## Thành phần

| Layer | File / module | Trách nhiệm |
|-------|---------------|-------------|
| Mapper | `src/logic/sheetStore/week.js` | `layoutPayload` / import `layout_meta` |
| Store | `src/store/dbStore.js` | normalize `weekColWidths`, `cellStyles`, `monthColWidths` |
| UI tuần | `src/components/SheetView.jsx` | nạp widths; `afterColumnResize` → `onWeekLayout`; sep row 16px |
| UI tháng | `src/components/MonthSheet.jsx` | nạp/ghi `monthColWidths` |
| App | `src/App.jsx` | `handleWeekLayout`, `handleMonthColWidths`; mark edit khi format/merge |
| CSS | `src/index.css` | `.week-cath-sep` compact |

## Luồng dữ liệu

1. User kéo cột tuần → `weekSizeRef` + `updateActiveSheet({ weekColWidths })` + `markWeekGridEdit`
2. Debounce push → `exportWeekRows` ghi `layout_meta`
3. F5 / ẩn danh → pull → `importWeekRows` áp `applyLayoutMeta` → HOT dùng saved widths

## Mô hình dữ liệu

```json
{
  "recordType": "layout_meta",
  "sheetId": "sh1",
  "value": {
    "weekColWidths": [78, 48, 48, 96, "..."],
    "weekRowHeights": [30, 30, "..."],
    "weekMerges": [{ "row": 0, "col": 3, "rowspan": 1, "colspan": 2 }],
    "cellStyles": { "w|AN|2026-12-01|S": { "bold": true } },
    "monthColWidths": { "task": 180, "d0": 72 }
  }
}
```

## Lỗi & edge cases

| Tình huống | Xử lý |
|------------|--------|
| Đổi số cột (sessions) | Chỉ dùng saved nếu `length === colCount`; không thì fit mặc định |
| Sheet cũ không có `layout_meta` | Bỏ qua — UI mặc định |
| Hàng sep | Luôn force 16px, bỏ qua manual row resize |
