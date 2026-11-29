# Design — F-218: Task editor persist lên Sheet

## Tổng quan

Root cause mất **Hiển thị** sau F5: `TaskEditorModal` ghi `task.display` vào store local, nhưng `TASK_HEADERS` / `exportTaskRows` **không có cột `display`**. Pull tab Task ghi đè `dept.tasks` → `taskDisplay()` mặc định `both`.

Cùng lỗ hổng: `warn`, `rotate` (editor) và `customCategories` (nhóm mới trong editor).

## Thành phần

| Layer | File | Trách nhiệm |
|-------|------|-------------|
| Headers | `src/logic/sheetStore/constants.js` | `display`, `warn`, `rotate`, `categoryLabel` (sau `locksJson`) |
| Push guard | `assertCriticalSheetTabsWritten` | Task/`NhanSu` skipped → lỗi FE |
| GAS `_meta` | `applyMetaFromPush_` | merge `customCategories` khi push (cần deploy lại Web App) |
| Mapper | `src/logic/sheetStore/task.js` | import/export + `importCustomCategories` |
| Bundle | `src/logic/sheetStore/bundle.js` | `_meta.customCategories` |
| Merge | `src/logic/tasksPullMerge.js` | giữ `customCategories` khi `tasksAt` fresh |
| UI editor | `TaskEditorModal.jsx` | nhãn «Lịch tuần» / «Lịch chuyên môn»; payload `display`/`categoryLabel` |
| Lưới tuần | `cathSchedule.js`, `SheetView.jsx`, `index.css` | hàng «Lịch chuyên môn» đậm/đen/nền trắng/canh trái |
| Export file | `scheduleExcelExport.js`, `schedulePdfExport.js` | cùng nhãn + style |
| GAS | `Code.gs` `writeSheet_` | không hardcode header Task — ghi rows FE |

## Luồng dữ liệu

1. Lưu Task → `markTaskEdit` → debounce push tab Task (header đủ cột).
2. Thêm/xóa nhóm custom → `markTaskEdit` → push `_meta.customCategories`.
3. Pull: `importTaskRows` đọc cột mới; `importCustomCategories(meta, tasks, fallback)`.
4. Sheet cũ thiếu cột: default BR-218-03.
5. Trong TTL: `mergeTasksOnPull` giữ tasks + customCategories local.

## Mô hình dữ liệu

- `task.display`: `'week' \| 'lower' \| 'both'`
- `task.warn`: boolean (mặc định true)
- `task.rotate`: boolean
- `task.categoryLabel`: string
- `dept.customCategories`: `{ key, label }[]`

## Lỗi & edge cases

| Tình huống | Xử lý |
|------------|--------|
| `warn` thiếu trên Sheet | **không** dùng `boolCell` trần (sẽ thành false) |
| `display` lạ | `both` |
| Nhóm builtin | không đưa vào `customCategories` |
| GAS | không đổi contract; cột mới = hàng header dài hơn |

## Bảo mật / quyền

Tab Task / `_meta` theo F-304 `canEdit` `tasks`.
