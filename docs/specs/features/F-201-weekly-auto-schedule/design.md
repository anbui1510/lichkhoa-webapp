# Design — F-201: Weekly Auto-Schedule

## Module trung tâm

`src/logic/schedulerEngine.js` — pure functions, import:

- `monthSchedule` — đọc ô tháng, ngày tuần
- `taskMatch`, `cellOrder`, `leaveRepeat`
- `staffDuties` — pin / duty task
- `traineePeriod`, `taskAlert`, `cathSchedule`, `taskDisplay`

## Pipeline

```text
emptyWeekGrid / grid hiện tại
  → Layer 1 (VG → RT)
  → Layer 2 (month pour + encode role)
  → Layer 3 (leave)
  → Layer 4 (teaching)
  → Layer 5 (pins + weekly tasks)
  → taskAlerts → warnings
```

## Cấu trúc grid

- Key ngoài: `staff.shortName`
- Key trong: `dayIndex` 0..6 (T2..CN)
- Session: `S`, `R`, `C`, `T` (+ metadata `isRT`)

## UI integration

`App.jsx` gọi `generateWeeklySchedule` khi user thao tác auto-fill; kết quả gán lại `sheet.grid` và merge warnings.

Hàng cảnh báo tuần (`SheetView` / `buildSessionAlertRow`): `warnings` + `roomWarnings` + `liveRoomShortageMessages` (F-211) + lock conflict + missing fixed task. Cảnh báo `(Sáng, Chiều)` được đặt vào **từng cột buổi**.

Lưới tuần (`SheetView`): sau hàng BS luôn chèn 1 hàng nhãn **«Lịch chuyên môn»** (`WEEK_SPECIALTY_SECTION_LABEL`) + `mergeCells` full width (`weekCathSeparatorMerge`) — chữ đậm đen, nền trắng, canh trái; hàng TT/TTCC (`buildCathDisplayRows`) đọc live từ `monthGrid` khi `source=month`.

Pour tháng→tuần: `readMonthCell` alias `tc`↔`truc_chinh`; `runAutoSchedule` dùng `ensureMonthRolesFromGrid`. Sau auto, HOT `loadData` chỉ khi `autoScheduleAt` đổi (tránh khóa lưới). Sửa Bù/Phép gọi `markStaffEdit`.

Đổi tab: không auto-pour tháng→tuần; `finishEditing` + `flushStore`; khi vào Lịch tuần `patchHotCells(weekData)` để hàng TT/TTCC (đọc live `monthGrid`) hiện lại sau `suspendRender`. Sửa ô tuần: `markWeekGridEdit` (`weekGridAt` trong quiet/pending push).

## Mở rộng

Thêm layer → **bắt buộc** cập nhật BR-201-xx trong spec và mô tả thứ tự trong file (comment header hiện có là source of truth ngắn).
