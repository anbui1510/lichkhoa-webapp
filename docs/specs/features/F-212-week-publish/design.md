# Design — F-212: Week publish

## Thành phần

| Layer | File | Trách nhiệm |
|-------|------|-------------|
| Logic | `src/logic/weekPublish.js` | status, mask, audit |
| Sheet SoT | `src/logic/sheetStore/week.js` | `publish_meta` export/import |
| Merge | `src/logic/weekCursorMerge.js` | remote `publishStatus` thắng local draft |
| App | `App.jsx` | handlers + mask `scheduleData` + flush Sheet khi Công bố |
| UI | `SheetToolbar.jsx`, `SheetView.jsx` | Công bố / Thu hồi + banner luôn hiện cho Mod |

## Luồng

1. Mod soạn tuần draft → User thấy banner “chưa công bố”.
2. Công bố → `publishStatus=published` + audit + `publish_meta` lên Sheet → User máy khác pull thấy lịch.
3. Thu hồi → draft lại; User mask.
