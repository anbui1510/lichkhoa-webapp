# Implementation Plan — F-307

**Spec:** [spec.md](./spec.md) · **Design:** [design.md](./design.md)

## Trạng thái

- [x] Spec / design
- [x] Code.gs remember + resolveMySheets
- [x] FE hook + App wiring + banner
- [x] TC-F307-01..04
- [x] Docs IT redeploy

## Tasks

| # | Task | Done |
|---|------|------|
| 1 | SDD + INDEX | [x] |
| 2 | Apps Script | [x] |
| 3 | FE | [x] |
| 4 | Tests | [x] |

## Smoke

1. Deploy Code.gs **New version** (cùng URL `/exec`).
2. Máy cũ: F5 / Đồng bộ → nhớ email.
3. Máy mới / ẩn danh: login Google → tự vào sổ (không điền link).
