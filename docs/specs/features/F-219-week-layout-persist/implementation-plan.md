# Implementation Plan — F-219: Persist layout lưới tuần

**Spec:** [spec.md](./spec.md) · **Design:** [design.md](./design.md)

## Trạng thái tổng

- [x] Spec approved
- [x] Design reviewed
- [x] Implementation
- [x] Tests (TC-F219-01, TC-F219-02)
- [ ] Manual smoke

## Tasks (theo thứ tự)

| # | Task | File dự kiến | Done |
|---|------|--------------|------|
| 1 | `layout_meta` export/import | `week.js` | [x] |
| 2 | normalize sheet fields | `dbStore.js` | [x] |
| 3 | SheetView persist + sep height | `SheetView.jsx`, `index.css` | [x] |
| 4 | MonthSheet col widths | `MonthSheet.jsx`, `App.jsx` | [x] |
| 5 | Tests + INDEX / F-304 | `tests/`, specs | [x] |

## Smoke test thủ công

1. Kéo cột BÁC SĨ rộng hơn → đợi sync / Lưu → F5 → độ rộng giữ.
2. Format đậm một ô tuần → F5 (sau push) → style còn.
3. Mở ẩn danh sau deploy → pull Sheet → layout khớp.
4. Hàng «Lịch chuyên môn» cao ~½ hàng BS.
