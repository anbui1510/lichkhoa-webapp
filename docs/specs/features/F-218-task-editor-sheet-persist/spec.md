# F-218: Quản lý Task — persist editor lên Google Sheet

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-304 (tab Task / `_meta`), F-201 (Hiển thị tuần vs khối chuyên môn) |
| Module | web |

## Mục tiêu

Mọi thuộc tính trong **Sửa Task** (Quản lý Task) ghi lên Google Sheet. Máy khác / ẩn danh / F5 kéo Sheet vẫn giữ nguyên, kể cả **Hiển thị**.

## Phạm vi

### In scope

- Tab **Task**: đủ cột cho field editor + `categoryLabel`
- `_meta.customCategories` (JSON) cho nhóm nghiệp vụ do user tạo trong editor
- Đổi nhãn nút Hiển thị: giữ «Lịch tuần»; «Trực chuyên môn» → **«Lịch chuyên môn»**
- Hàng phân tách lưới tuần: nhãn **«Lịch chuyên môn»** (F-201 BR-201-09)

### Out of scope

- Đổi GAS `writeSheet_` (bridge ghi đúng hàng FE gửi)
- Migrate Task editor sang shadcn

## Thuộc tính Task editor ↔ Sheet

| Field editor | Cột / nơi ghi | Ghi chú |
|--------------|---------------|---------|
| `code`, `name`, `category`, `scope` | Task | đã có |
| `dutyRole`, `encodeDuty` | Task | đã có |
| `buRt`, `buVg`, `deltaRt`, `deltaVg` | Task | đã có |
| `fixedDays`, `fixedSlots` | `fixedDaysJson`, `fixedSlotsJson` | đã có |
| `locks`, `owners`, `ownerOrder` | `*Json` | đã có |
| `bgColor`, `textColor`, `description` | Task | đã có |
| **`display`** (Hiển thị) | **`display`** | `week` \| `lower` \| `both`; thiếu cột → `both` |
| **`warn`** (Cảnh báo) | **`warn`** | thiếu cột → `true` |
| **`rotate`** (Xoay vòng) | **`rotate`** | thiếu cột → `false` |
| Nhãn nhóm (kể cả custom) | **`categoryLabel`** | tái tạo `customCategories` |
| Thêm/xóa nhóm custom | **`_meta.customCategories`** | JSON `[{key,label}]` |
| `session`, `blocker`, `delta`, `triggerRT` | Task | không hiện editor; giữ khứ hồi |

## Ràng buộc nghiệp vụ

| ID | Điều kiện | Kết quả |
|----|-----------|---------|
| BR-218-01 | Lưu Hiển thị «Lịch tuần» / «Lịch chuyên môn» / cả hai | `display` = `week` / `lower` / `both` lên tab Task |
| BR-218-02 | F5 / máy khác pull Task | `display`, `warn`, `rotate` khớp bản đã lưu |
| BR-218-03 | Sheet cũ thiếu cột mới | `display=both`, `warn=true`, `rotate=false` (không tắt cảnh báo oan) |
| BR-218-04 | Thêm nhóm nghiệp vụ custom | `_meta.customCategories` + `categoryLabel` trên dòng Task |
| BR-218-05 | Nút Hiển thị | Nhãn «Lịch tuần» và «Lịch chuyên môn» |
| BR-218-06 | Sửa Task / nhóm | `markTaskEdit` + `flushStore` ngay; pull TTL giữ `tasks` **và** `customCategories` local |
| BR-218-07 | Bridge `skipped` có `Task` khi đang có tasks | FE báo lỗi rõ (không im lặng chỉ local) |
| BR-218-08 | Cột Hiển thị trên Sheet | Header đúng tên **`display`** (sau `locksJson`); giá trị `week`/`lower`/`both` |
| BR-218-09 | Thêm mới / sao chép Task | Giữ `session`/`blocker`/`triggerRT`/`delta` (seed) lên object lưu → Sheet; task trống mới mặc định `SANG_CHIEU` / blocker true |

## Test cases

| ID | Mô tả | Kỳ vọng |
|----|-------|---------|
| TC-F218-01 | `TASK_HEADERS` | có `display`, `warn`, `rotate`, `categoryLabel` |
| TC-F218-02 | export/import Task | giữ `display=lower`, `warn=false`, `rotate`, `categoryLabel` |
| TC-F218-03 | Hàng Task không có 4 cột mới | `display=both`, `warn=true`, `rotate=false` |
| TC-F218-04 | `_meta.customCategories` round-trip | import ra đúng `key`/`label` |
| TC-F218-05 | `_meta` trống, Task có `categoryLabel` | tái tạo `customCategories` |
| TC-F218-06 | `mergeTasksOnPull` `tasksAt` fresh | giữ `customCategories` local |
| TC-F218-07 | `assertCriticalSheetTabsWritten` Task skipped | throw 403 |
| TC-F218-08 | Header export Task | `locksJson` rồi `display`,`warn`,`rotate`,`categoryLabel` |
| TC-F218-09 | Copy task → Sheet | `session`/`blocker`/`triggerRT` còn trên export |
| TC-F201-CATH-13 | Merge hàng phân tách | colspan full; ô đầu «Lịch chuyên môn» |
| TC-F201-CATH-20 | `blankWeekSeparatorRow` | nhãn «Lịch chuyên môn» |

## Definition of Done

- [x] `design.md` / `implementation-plan.md`
- [x] Cột Task + `_meta.customCategories`
- [x] Nhãn editor + hàng phân tách tuần
- [x] Unit test TC-F218-* / TC-F201-CATH-13/20
- [x] `npm run sdd:check`
