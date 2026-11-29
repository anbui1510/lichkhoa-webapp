# Implementation Plan — F-215: Public / khóa tháng + User sửa

**Spec:** [spec.md](./spec.md) · **Design:** [design.md](./design.md)

## Trạng thái tổng

- [x] Spec approved
- [x] Design reviewed
- [x] Implementation
- [x] Tests (TC-F215-*)
- [ ] Manual smoke

## Tasks (theo thứ tự)

| # | Task | File dự kiến | Done |
|---|------|--------------|------|
| 1 | `monthPublish.js` + unit tests | `src/logic/monthPublish.js`, `tests/monthPublish.test.js` | [x] |
| 2 | Persist meta F-304 | `src/logic/sheetStore/month.js` | [x] |
| 3 | `requireScheduleWrite` leave \|\| month | `mayWriteSchedule.js` + middleware + tests | [x] |
| 4 | MonthLockHeaderControl | `src/components/MonthLockHeaderControl.jsx` | [x] |
| 5 | Toolbar Public/Unpublish tháng + banners | `SheetToolbar.jsx`, `SheetView.jsx`, `App.jsx` | [x] |
| 6 | Effective readOnly / palette gate | `App.jsx`, `SheetView.jsx`, `MonthSheet.jsx` | [x] |
| 7 | `sdd:check` + INDEX | `docs/specs/INDEX.md` | [x] |

## Ghi chú triển khai

- Legacy: thiếu status → published (không phá lịch đang chạy).
- Tháng mới / open month fresh → draft (khi tạo tháng mới trong app).
- Rollback: gỡ meta status → User lại thấy (legacy published).

## Smoke test thủ công

1. Mod tạo/mở tháng → User thấy trống + banner chưa công bố.
2. Mod Public → User thấy + sửa được ô / kéo staff.
3. Đặt `monthLockAt` quá khứ → User không sửa; Mod vẫn sửa.
4. Unpublish → User mask lại.
