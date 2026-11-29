# Implementation Plan — F-218

**Spec:** [spec.md](./spec.md) · **Design:** [design.md](./design.md)

## Trạng thái tổng

- [x] Spec / design
- [x] Tests TC-F218-01..06 (red → green)
- [x] Mapper Task + `_meta.customCategories`
- [x] Editor nhãn + hàng phân tách tuần
- [x] `sdd:check`

## Tasks

| # | Task | File | Done |
|---|------|------|------|
| 1 | Spec F-218 + INDEX + F-304/F-201 BR/TC | `docs/specs/` | [x] |
| 2 | Tests fail trước | `tests/taskSheetPersist.test.js` | [x] |
| 3 | TASK_HEADERS + import/export | `sheetStore/task.js`, `constants.js` | [x] |
| 4 | `_meta` + merge pull | `bundle.js`, `tasksPullMerge.js` | [x] |
| 5 | Editor + markTaskEdit nhóm | `TaskEditorModal.jsx`, `App.jsx` | [x] |
| 6 | Hàng «Lịch chuyên môn» + Excel/PDF | `cathSchedule.js`, `SheetView`, CSS, export | [x] |

## Ghi chú triển khai

Push Task lần đầu sau deploy ghi header mới lên Sheet (GAS `writeSheet_` clear + setValues). Không bump `schemaVersion`.

## Smoke

1. Quản lý Task → TT chính → Hiển thị chỉ «Lịch chuyên môn» → Lưu → F5 → vẫn chỉ khối dưới.
2. Lịch tuần: hàng trắng giữa BS và TT ghi **Lịch chuyên môn**.
