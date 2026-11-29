# Design — F-212: Week publish

## Thành phần

| Layer | File | Trách nhiệm |
|-------|------|-------------|
| Logic | `src/logic/weekPublish.js` | status, mask, audit |
| Sheet SoT | `src/logic/sheetStore/week.js` | `publish_meta` export/import |
| Merge | `src/logic/weekCursorMerge.js` | remote `publishStatus` thắng local draft |
| App | `App.jsx` | handlers + `useConfirm` + mask `scheduleData` + flush Sheet khi Công bố |
| UI | `SheetToolbar.jsx` | Nút Công bố / Thu hồi cùng hàng thanh công cụ |
| UI | `ConfirmDialog` | Popup xác nhận trước khi Công bố / Thu hồi |
| UI | `SheetView.jsx` | Banner chỉ khi User bị mask draft |

## Luồng

1. Mod soạn tuần draft → User thấy banner “chưa công bố”.
2. Mod bấm **Công bố** trên toolbar → ConfirmDialog → xác nhận → `published` + audit + `publish_meta` Sheet.
3. Mod bấm **Thu hồi** → ConfirmDialog (danger) → draft; User mask.
