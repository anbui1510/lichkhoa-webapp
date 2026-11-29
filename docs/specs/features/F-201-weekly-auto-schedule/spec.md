# F-201: Sinh lịch tuần tự động (Weekly Auto-Schedule)

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-301 (quyền sửa tab week) |
| Module | web (logic thuần) |

## Mục tiêu

Từ lịch tháng, nghỉ, dạy, pin bác sĩ và danh sách task — điền **lưới tuần** đang mở theo thứ tự ưu tiên cố định, không ghi đè ô đến từ roster tháng khi nghỉ conflict.

## Phạm vi

### In scope

- Hàm `generateWeeklySchedule(...)` trong `src/logic/schedulerEngine.js`
- 5 lớp (layer) xử lý tuần tự — mô tả BR bên dưới
- Cảnh báo qua `taskAlerts` / warnings sau sinh

### Out of scope

- UI nút bấm (component gọi hàm — xem `App.jsx` / toolbar)
- Persist — caller merge kết quả vào sheet state

## Input / output (hợp đồng hàm)

**Input (tóm tắt):** department state: `staff`, `tasks`, `grid` hiện tại, `startDate`, month data, leave/study registrations, day session config, locks.

**Output:** `{ grid, warnings, roomWarnings?, ... }` — grid mới sau 5 layer; warnings không trùng lặp (caller có thể `sameAlerts`).

## Ràng buộc nghiệp vụ (layers)

| ID | Layer | Hành vi |
|----|-------|---------|
| BR-201-01 | 1 | Chủ nhật tuần trước VG → Thứ 2 sáng/chiều RT |
| BR-201-17 | 1 | Nguồn VG Layer 1: **chỉ** lịch tháng buổi **Chiều/Tối** role mã hóa → VG (không đọc token VG cũ trên sheet tuần; TK1/TC Sáng ngày sau ≠ VG đêm trước) |
| BR-201-02 | 2 | Copy roster tháng vào ô tuần khớp ngày; task “mã hóa vào gác” map sang mã cùng role |
| BR-201-02b | 2 | Chỉ TT/TTCC (cath-only) bỏ pour hàng BS khi `display=lower` / có hàng cath; **thường trực** (truc_chinh/cot1…) luôn đổ hàng BS — hàng cath legacy cùng key **không** chặn Layer 2 |
| BR-201-02c | 2 | `taskForRole`: khớp task qua `monthRoleFromTask` (vd. label «TT chính» ↔ code `TT`) khi thiếu `taskId` |
| BR-201-03 | 3 | Nghỉ đăng ký — **từ chối** nếu ô đã từ roster tháng |
| BR-201-04 | 4 | Lịch dạy đăng ký |
| BR-201-05 | 5 | Pin bác sĩ trước; task tuần theo thứ tự Quản lý Task; task tháng / P, BÙ, CT, H không pour tuần |
| BR-201-06 | Session | Task khoa chỉ slot Sáng/Chiều đã chọn; khóa chỉ block session đó |
| BR-201-07 | Bấm nút «Tự động xếp lịch» | Confirm «Bạn có chắc chắn muốn tự động xếp lịch không?» — Hủy thì không chạy; Đồng ý thì sinh lại lưới từ tháng/nghỉ/task (mọi lần bấm) |
| BR-201-08 | Hàng task dưới (TT chính/phụ, TTCC…) `source=month` | Luôn đồng bộ tên từ lịch tháng theo ngày/session — không bị cathGrid rỗng khóa; đọc thử preset + `role_*` legacy + alias (remap `tt_chinh` không làm mất ô cũ) |
| BR-201-09 | Lưới tuần | 1 hàng phân tách giữa BS và khối lịch chuyên môn: nhãn **«Lịch chuyên môn»**, đậm, chữ đen, nền trắng, canh trái; merge ô đầu → ô cuối |
| BR-201-10 | Đọc ô tháng | Alias khóa `tc`↔`truc_chinh` (và cot1/c1, tt/tt_chinh, ttcc…) khi pour / hiển thị |
| BR-201-13 | Task TT/TTCC → dòng tháng / hàng cath | `monthRoleFromTask` gắn `tt_chinh`/`tt_phu`/`ttcc` (không `role_<id>`); cath `role_*`+label TT đọc lại `tt_chinh` |
| BR-201-11 | Sau auto-schedule | `loadData` HOT chỉ khi `autoScheduleAt` đổi — không khóa/ghi đè ô đang sửa |
| BR-201-12 | Sửa Bù/Phép trên lưới tuần | Lưu staff + `markStaffEdit` (không bị pull Sheet ghi đè) |
| BR-201-14 | Đổi tab Tháng → Tuần | **Không** auto-pour — chỉ nút «Tự động xếp lịch» (có confirm). `finishEditing` + `flushStore`; paint lại HOT từ `weekData` (TT/TTCC live month) khi vào tab tuần |
| BR-201-15 | Sửa ô / ghi chú lịch tuần | `markWeekGridEdit` — quiet pull + vẫn push Sheet dù remote `_meta` mới hơn |
| BR-201-16 | Hàng cảnh báo tuần | Gộp `warnings` + `roomWarnings` + `liveRoomShortageMessages` + lock conflict + missing fixed task. Thiếu bệnh phòng hiện `Thiếu BP {phòng}` **từng buổi** (Sáng và Chiều nếu cả hai thiếu) — không ẩn khi cùng ô với Thiếu T1 / RO khóa VG |

## Test cases (manual / future automated)

| ID | Mô tả | Kỳ vọng |
|----|-------|---------|
| TC-F201-01 | Tuần trống + roster tháng có VG CN | T2 có RT đúng người |
| TC-F201-01b | TK1 Chiều CN = HƯNG; TK1 Sáng T2 = AN; sheet tuần cũ có VG giả cho AN | HƯNG có RT T2; AN **không** RT T2 (chỉ TN nếu đổ Sáng) |
| TC-F201-02 | Ô tháng đã có mã + đăng ký nghỉ trùng | Nghỉ không ghi đè |
| TC-F201-03 | Task chỉ session Chiều | Không xuất hiện ở Sáng |
| TC-F201-04 | `buildWeekDays` với ngày lễ trong `HOLIDAY_DICTIONARY` | `isHoliday === true` |
| TC-F201-05 | `taskForRole` dòng `truc_chinh` | Khớp task `TC` + `encodeDuty` |
| TC-F201-06 | Pour tháng → tuần T7/CN Chiều | Ô ghi `VG` không phải `TC` |
| TC-F201-06b | C1 `dutyRole=vao_gac` + `encodeDuty` | Chiều encode vẫn `VG`, không `C1` |
| TC-F201-CATH-09 | TT chính `display=both` | `monthRoleUsesCathRow` false → đổ ô BS |
| TC-F201-CATH-10 | TT chính `display=lower` | Chỉ hàng task dưới; không đổ ô BS |
| TC-F201-07 | `normalizeWeekStartIso` | ISO hợp lệ giữ nguyên |
| TC-F201-08 | `buildWeekDays('')` | 7 ngày, `dateStr` không chứa NaN |
| TC-F201-11 | Bấm auto lần 2 | Confirm → sinh lại (stamp `autoScheduleAt`, lưới HOT loadData) |
| TC-F201-CATH-12 | month + cathGrid stub `''` | Vẫn hiện tên từ monthGrid |
| TC-F201-CATH-13 | `weekCathSeparatorMerge` + nhãn | Merge full width; ô đầu «Lịch chuyên môn» |
| TC-F201-CATH-20 | `blankWeekSeparatorRow` | Nhãn Lịch chuyên môn |
| TC-F201-12 | `readMonthCell` role `tc`, grid `truc_chinh` | Đọc được tên |
| TC-F201-13 | Pour tuần roles=`tc` grid=`truc_chinh` | Ô BS có TN/VG (encode) + SN vẫn đổ |
| TC-F201-18 | Cath legacy `truc_chinh` + không khớp task TC | Vẫn đổ TN/VG (+ SAPK) lên hàng BS |
| TC-F201-19 | `tt_chinh` không `taskId`, task code `TT`, `display=both` | Ô BS có `TT` (không chỉ SAPK) |
| TC-F201-CATH-05b | `monthRoleUsesCathRow(truc_chinh)` + cath legacy | `false` — không chặn thường trực |
| TC-F201-CATH-14 | TT + cathGrid stub | Tên từ monthGrid |
| TC-F201-CATH-15 | cath `role_task_tt` label TT | `monthKey`→`tt_chinh`, hiện tên tháng |
| TC-F201-CATH-16 | remap `tt_chinh` nhưng `monthGrid` còn `role_*` | Vẫn hiện tên từ ô legacy |
| TC-F201-CATH-17 | TTCC chính/phụ `role_*` riêng | Không đè nhầm sang một khóa `ttcc` |
| TC-F201-14 | `weekGridHasContent` lưới trống | false |
| TC-F201-15 | ô có SN | true (note không tính) |
| TC-F201-16 | `weekGridAt` | quiet + pending push |
| TC-F201-17 | Alert row T3: T1 + BP cc + RO khóa VG | `Thiếu BP cc` ở Sáng **và** Chiều (xem TC-F211-18) |

Automated hiện có: `buildWeekDays` / `addIsoDays` có thể unit test — chưa bắt buộc trong PR này.

## Definition of Done

- [x] Logic 5 layer trong `schedulerEngine.js`
- [x] Spec/design/plan retro
- [ ] Unit test grid layers (backlog)
