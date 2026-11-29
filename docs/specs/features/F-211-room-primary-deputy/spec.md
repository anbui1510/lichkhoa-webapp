# F-211: Phân công bệnh phòng chính/phụ + Auto tuần (Epic 3.1–3.4)

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-201, F-210 |
| Module | web (logic + UI) |

## Mục tiêu

Bảng Phân công bệnh phòng (doctor-first) + Auto tuần đổ BP theo task Bệnh phòng; hai lượt BP chính → BP hỗ trợ; cảnh báo thiếu gộp theo danh sách phòng.

## Phạm vi

### In scope

- `roomTable` doctor-first: hàng 1 = `shortName` BS tuần (lọc StudyFrom–StudyTo); hàng 2 = **BP chính**; hàng 3 = **BP hỗ trợ**
- Gate: chỉ BS có task BP (`owners`, hoặc chưa gán owners → mọi BS) mới được đổ phòng
- `placeWards` 2 lượt; gộp cảnh báo nhiều phòng
- HV/Hỗ trợ (title/position) vẫn đổ khi có tên phòng; **không** phát cảnh báo thiếu cho nhóm này

### Out of scope

- Public/Unpublish (F-212)
- Toolbar Sheets P1/P2

## Ràng buộc nghiệp vụ

| ID | Điều kiện | Kết quả mong đợi |
|----|-----------|------------------|
| BR-211-01 | Setup | Cột = BS tuần; hàng 1 shortName; hàng 2 **BP chính** / hàng 3 **BP hỗ trợ**; nhãn cũ Chính/Hỗ trợ map → BP chính/BP hỗ trợ |
| BR-211-01b | Staff có StudyFrom–StudyTo | Chỉ hiện cột BS khi tuần chứa khoảng ngày (`traineeOnWeek`) |
| BR-211-02 | Phòng có tên, thiếu BS trên BP chính | Cảnh báo «chưa có BS chính» |
| BR-211-08 | Không có task BP (không nằm `owners` khi task đã gán owners) | Không đổ phòng cho người đó |
| BR-211-03 | Lượt 1 — hàng **BP chính** theo **từng cột** | BS cột có tên phòng + có task BP + không bị khóa (RT **không** khóa BP trừ khi task RT ghi `locks` chứa bp) → đổ phòng của cột đó; nhiều cột cùng phòng → mỗi BS vẫn nhận độc lập |
| BR-211-03b | Lượt 1 bị khóa (SN/RO/SAPK/T2… có locks bp) hoặc không task BP | Không đổ cột đó; **chưa** cảnh báo |
| BR-211-03c | Lượt 2 — hàng **BP hỗ trợ** (khi phòng chưa ai nhận) | Có task BP + free → đổ; có task nhưng bị chặn / không có task BP → thiếu |
| BR-211-04 | Cả 2 lượt không ai nhận được | Cảnh báo thiếu (chỉ khi duty có BS chính khoa); gộp nhiều phòng: `Bệnh phòng b2, b3, b4, b9: không xếp…` → short `Thiếu BP b2, b3, b4, b9` |
| BR-211-04b | Lưới tuần sửa tay | `liveRoomShortageMessages` cùng quy tắc 2 lượt + gộp + không warn HV-only |
| BR-211-05 | Auto tuần | BR-201-01…06 giữ nguyên trừ phòng (FR5) |
| BR-211-06 | Warning “chưa chọn Trách nhiệm” nhưng task đã trên grid | Lọc bỏ (OQ-1 subset) |
| BR-211-07 | Staff hiện trên Lịch tuần | Đổ `shortName` lên hàng đầu; giữ tên phòng theo cột |
| BR-211-20 | position/title = Hỗ trợ / Học viên | Vẫn đổ BP nếu ô có tên phòng + có task BP; **không** cảnh báo thiếu cho duty chỉ gồm nhóm này |
| BR-211-20c | HV/Hỗ trợ đã có tên phòng trên lưới (vd. AN=`cc`) nhưng BS khoa (BP chính/hỗ trợ) bị khóa | Vẫn **Thiếu BP** — HV có phòng **không** đủ phủ cảnh báo; chỉ BS khoa (`isCoreWardDoctor`) mới hết thiếu |

## Test cases

| ID | Mô tả | Kỳ vọng |
|----|-------|---------|
| TC-F211-01 | Migrate legacy | 1 phòng, chính + phụ |
| TC-F211-02 | Thiếu chính | Warning |
| TC-F211-03 | Chính nghỉ, phụ free | Phụ nhận P1 cả S+C |
| TC-F211-03b | Chính free + hỗ trợ free | Chỉ chính nhận phòng (hỗ trợ không đổ khi chính đã phủ) |
| TC-F211-04 | False warning filter | Drop no-owner khi đã đặt |
| TC-F211-07 | Cột vai trò | Sửa trực tiếp trên lưới |
| TC-F211-08 | Pull Sheet sau sửa phòng | `roomTable` cục bộ giữ ~2 phút |
| TC-F211-09 | `isDoctorAssignmentLabel` | Nhận BS / BS chính / Phụ trách |
| TC-F211-10 | `applyWeekStaffToDoctorRow` | Hàng đầu = shortName; labels `['BS','BP chính','BP hỗ trợ']` |
| TC-F211-10b | Giữ tên phòng khi reorder BS | Phòng theo cột khớp shortName |
| TC-F211-11 | Sync staff | Không xóa nhãn BP chính/BP hỗ trợ |
| TC-F211-12 | roomDutiesOf doctor-first | cc: primary=TRANG, deputies=[THỊNH] |
| TC-F211-13 | Trang khóa BP | Thịnh nhận cc (hỗ trợ) |
| TC-F211-13b | Trang free + Thịnh hỗ trợ free | Chỉ TRANG có cc |
| TC-F211-14 | Trang SAPK + Thịnh TT khóa | roomWarnings thiếu cc |
| TC-F211-15 | shortMissingLabel gộp | `Thiếu BP b2, b3` |
| TC-F211-16 | live shortage | Alert row có Thiếu BP |
| TC-F211-17 | Ô TT chính khóa BP | live vẫn thiếu |
| TC-F211-18 | Thiếu S+C | Thiếu BP ở Sáng và Chiều |
| TC-F211-19 | TT display=lower | Không đổ hỗ trợ khi hỗ trợ bị khóa |
| TC-F211-20 | HV trên BP chính có b2 | Đổ b2; **không** roomWarnings / live thiếu |
| TC-F211-20b | BS Cột free trên BP chính | Không cảnh báo thiếu |
| TC-F211-20c | Trang SAPK + Thịnh TT + AN(HV) có cc | Vẫn roomWarnings / live `Thiếu BP cc` |
| TC-F211-21 | Nhiều phòng thiếu cùng buổi | Một message gộp `Bệnh phòng b2, b3, b4` |

## Tiêu chí hoàn thành

- [x] design + implementation-plan
- [x] TC-F211 cập nhật theo 2 lượt
- [x] Không phá F-201 layers ngoài placeWards
