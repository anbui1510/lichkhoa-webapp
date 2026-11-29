# Implementation Plan — F-304

**Spec:** [spec.md](./spec.md) · **Design:** [design.md](./design.md)

## Trạng thái

- [x] Spec / design
- [x] `google-apps-script/` bridge
- [x] `src/logic/sheetStore/`
- [x] `src/features/sheetSync/` + `scheduleStoreClient`
- [x] App wiring + Connect Sheet dialog
- [x] Tests TC-F304-01..04
- [x] DEPLOY-GOOGLE-SHEETS.md
- [x] Bootstrap khoa mới (Code.gs + FE) — TC-F304-07..09
- [x] Đồng bộ 2 chiều eventual (pull focus/interval, push conflict hint)

## Tasks

| # | Task | Done |
|---|------|------|
| 1 | SDD + INDEX + ARCHITECTURE | [x] |
| 2 | Sheet template CSV + deploy doc | [x] |
| 3 | Apps Script | [x] |
| 4 | Mapper + tests | [x] |
| 5 | FE adapter + App.jsx | [x] |
| 6 | F-218 Task `display`/`warn`/`rotate`/`categoryLabel` + `_meta.customCategories` | [x] |
| 7 | Bridge retry + abort khi thoát/đăng nhập liên tục (BR-304-45/46) | [x] |
| 8 | F5 soft-cache + queue + skip getProfile (BR-304-47) | [x] |
| 9 | F5 im lặng khi cache fresh; không notice trừ Đồng bộ tay | [x] |
| 10 | Same-origin `/api/sheet-bridge` + never-spam push (BR-304-48/49) | [x] |
