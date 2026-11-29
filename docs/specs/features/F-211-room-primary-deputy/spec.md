# F-211: Phân công bệnh phòng chính/phụ + Auto tuần (Epic 3.1–3.4)

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-201, F-210 |
| Module | web (logic + UI) |

## Mục tiêu

Bảng Phân công bệnh phòng hỗ trợ BS chính + BS phụ có thứ tự; Auto tuần (`placeWards`) thử chính → phụ → trống; giảm cảnh báo giả subset OQ-1.

## Phạm vi

### In scope

- `roomTable` doctor-first: hàng 1 = `shortName` BS (đổ từ Lịch tuần); hàng 2–3 = tên phòng (không nhãn «Tên bệnh phòng»)
- Migrate legacy doctor-column → chính/phụ
- `placeWards` policy phụ nhận hết cả ngày; không ½ phòng; không BS ngoài list
- Cảnh báo thiếu BS chính; filter false warnings subset
- Auto tuần 1 click giữ F-201 layers (persist qua store / F-210)

### Out of scope

- Public/Unpublish (F-212)
- Full OQ-1 list ngoài subset sprint
- Toolbar Sheets P1/P2

## Ràng buộc nghiệp vụ

| ID | Điều kiện | Kết quả mong đợi |
|----|-----------|------------------|
| BR-211-01 | Setup | Cột = BS tuần; hàng 1 shortName; hàng 2–3 tên phòng; lưu `roomTable` SoT |
| BR-211-02 | Phòng có tên, thiếu chính | Cảnh báo rõ |
| BR-211-03 | Auto; chính miss session (khóa BP / nghỉ) | Thử **Hỗ trợ** theo phòng; hỗ trợ nhận buổi còn trống |
| BR-211-03b | Hàng **Chính** | BS ưu tiên xếp phòng trong ô (vd. Trang→cc, Thịnh→b6) |
| BR-211-03c | Hàng **Hỗ trợ** | BS nhận phòng đó **chỉ khi** BS Chính của phòng bị chặn BP (SN/RO/PKTC…); **lúc có lúc không trên lưới là đúng** — không phải lỗi (vd. An/Hưng hỗ trợ: chỉ nhận BP buổi chính bận RT/VG/TT…) |
| BR-211-04 | Hết chính + hỗ trợ | Trống + `roomWarnings` / live alert `Thiếu BP …` (vd. cc); cảnh báo theo **từng buổi** còn thiếu (không nuốt khi chỉ xếp được 1 buổi); hiện trên **cả Sáng và Chiều** khi cả hai buổi thiếu (không bị Thiếu T1/HV che) |
| BR-211-04b | Lưới tuần sửa tay (không auto) | `liveRoomShortageMessages` vẫn hiện Thiếu BP khi chính+hỗ trợ bị khóa BP |
| BR-211-04c | Token ô «TT chính» / task code `TT` | Khớp task khóa BP (không chỉ so mã tuyệt đối) |
| BR-211-04d | TT chính `display=lower` trên lịch tháng | Tên BS trên hàng tháng vẫn khóa BP (không đổ phòng cho hỗ trợ đó) |
| BR-211-05 | Auto tuần | BR-201-01…06 giữ nguyên trừ phòng (FR5) |
| BR-211-06 | Warning “chưa chọn Trách nhiệm” nhưng task đã trên grid | Lọc bỏ (OQ-1 subset) |
| BR-211-07 | Staff hiện trên Lịch tuần | Đổ `shortName` lên **hàng đầu**; nhãn cột trái `BS` / `Chính` / `Hỗ trợ`; không xóa nhãn khi sync |
| BR-211-20 | HV/Hỗ trợ (title/position) trên hàng Chính có phòng | Vẫn đổ BP lên lịch tuần; **không** đủ để hết cảnh báo — nếu không có BS chính khoa (không phải HV/Hỗ trợ) free/có phòng → vẫn `Thiếu BP` / roomWarnings |

## Test cases

| ID | Mô tả | Kỳ vọng |
|----|-------|---------|
| TC-F211-07 | Cột vai trò (BS chính/phụ) | Sửa trực tiếp trên lưới chính/phụ |
| TC-F211-08 | Pull Sheet sau sửa phòng | `roomTable` cục bộ giữ ~2 phút |
| TC-F211-01 | Migrate legacy | 1 phòng, chính + phụ |
| TC-F211-02 | Thiếu chính | Warning |
| TC-F211-03 | Chính nghỉ, phụ free | Phụ nhận P1 cả S+C |
| TC-F211-04 | False warning filter | Drop no-owner khi đã đặt |
| TC-F211-09 | `isDoctorAssignmentLabel` | Nhận BS / BS chính / Phụ trách; không nhận Tên bệnh phòng |
| TC-F211-10 | `applyWeekStaffToDoctorRow` | Hàng đầu = shortName; labels `['BS','Chính','Hỗ trợ']` |
| TC-F211-10b | Giữ tên phòng khi reorder BS | Phòng theo cột khớp shortName |
| TC-F211-11 | Sync staff | Không xóa nhãn Chính/Hỗ trợ |
| TC-F211-12 | roomDutiesOf doctor-first | cc: primary=TRANG, deputies=[THỊNH] |
| TC-F211-13 | Trang có PKTC khóa BP | Thịnh nhận cc (hỗ trợ) |
| TC-F211-14 | Trang SAPK + Thịnh TT chính (khóa BP) T3 | `roomWarnings` có Bệnh phòng cc / không xếp |
| TC-F211-15 | shortMissingLabel `(Sáng, Chiều)` | `Thiếu BP cc` |
| TC-F211-16 | live shortage trên grid tay | Alert row có `Thiếu BP cc` |
| TC-F211-17 | Ô «TT chính», task code `TT` khóa BP | `liveRoomShortageMessages` vẫn thiếu cc |
| TC-F211-18 | Cùng T3 với Thiếu T1 + RO khóa VG | `Thiếu BP cc` ở **Sáng và Chiều** |
| TC-F211-19 | TT chính display=lower trên tháng | Auto không đổ cc cho hỗ trợ; `roomWarnings` thiếu cc |
| TC-F211-20 | HV trên Chính phòng b2; không BS cột | Đổ b2 cho HV; `roomWarnings` / live vẫn thiếu BP b2 |

## Tiêu chí hoàn thành

- [x] design + implementation-plan
- [x] TC-F211-01..04
- [x] Không phá F-201 layers ngoài placeWards
