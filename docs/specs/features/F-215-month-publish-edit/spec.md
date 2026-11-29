# F-215: Public / khóa tháng + User sửa lịch tháng (Epic 4.3)

| Trường | Giá trị |
|--------|---------|
| Trạng thái | implemented |
| Phụ thuộc | F-105, F-210, F-212, F-214, F-301, F-304 |
| Module | cả hai |

## Mục tiêu

Mod/Admin xếp lịch tháng ở trạng thái draft (User không thấy nội dung). Sau Public, User xem và tự sửa/xóa ô tháng như Sheet cho đến `monthLockAt`. Hết hạn khóa chỉ Mod/Admin sửa. Không workflow đề nghị/chấp nhận.

## Phạm vi

### In scope

- `monthPublishStatus`: `draft` \| `published` theo `monthKey` trên sheet
- User/member mask draft → lưới trống + banner
- Mod/Admin Public / Unpublish trên toolbar tab tháng
- User sửa ô tháng khi **published** và `isMonthWindowOpen(monthLockAt)`
- UI khóa tháng (header control + banner) — mirror F-214 leave
- User (role) được `PUT /api/schedule/data` khi cửa sổ tháng còn mở (mở rộng F-214)
- Persist meta `monthPublishStatus` qua F-304 `LichThang` / F-210 JSON
- Stub `auditLog` tháng cho Public/Unpublish/đổi khóa (nền F-219)

### Out of scope

- Audit tab đầy đủ + snapshot restore (F-219)
- Đề nghị/chấp nhận đổi ca
- Auto xếp tháng
- F-216 lịch học
- OT/CRDT realtime

## Yêu cầu chi tiết

### UI

- Tab Lịch tháng: Public / Unpublish (Mod/Admin); banner draft / đã khóa
- Header control khóa tháng (cạnh tiêu đề tháng) — Mod/Admin đặt `monthLockAt`
- User: `readOnly` khi draft (mask) hoặc hết cửa sổ; sau Public + cửa sổ mở → sửa/kéo palette như Mod
- Account vẫn cấu hình `monthLockAt` (F-214)

### Data / sync

- Meta `monthPublishStatus` trên sheet theo `monthKey`
- F-304: export/import qua `LichThang` field `meta` / key `monthPublishStatus`
- F-210: nằm trong JSON sheet; User PUT khi leave **hoặc** month window mở

## Ràng buộc nghiệp vụ

| ID | Điều kiện | Kết quả mong đợi |
|----|-----------|------------------|
| BR-215-01 | Không có `monthPublishStatus` | Coi `published` (legacy) |
| BR-215-02 | Tháng mới / Unpublish | `draft` |
| BR-215-03 | User + draft | Mask lưới trống + banner chưa công bố |
| BR-215-04 | Mod/Admin Public | `published`; User thấy nội dung |
| BR-215-05 | User sửa ô | Chỉ khi `published` và `isMonthWindowOpen` |
| BR-215-06 | `now >= monthLockAt` | User read-only; Mod/Admin vẫn sửa |
| BR-215-07 | Public/Unpublish/đổi khóa | Append stub `auditLog` tháng |
| BR-215-08 | Chưa cấu hình `monthLockAt` | Cửa sổ tháng coi như **mở** (F-214) |
| BR-215-09 | User PUT SoT | Được khi leave **hoặc** month window mở |

## Test cases

| ID | Mô tả | Input | Kỳ vọng |
|----|-------|-------|---------|
| TC-F215-01 | Legacy không status | sheet cũ | `published` |
| TC-F215-02 | Mask User draft | User + draft | mask true |
| TC-F215-03 | Mod thấy draft | Mod + draft | mask false |
| TC-F215-04 | Public | Mod Public | status published + audit |
| TC-F215-05 | Unpublish | Mod Unpublish | draft + audit |
| TC-F215-06 | User edit published + open | published, lock future | `canUserEditMonth` true |
| TC-F215-07 | User edit locked | published, lock past | false |
| TC-F215-08 | User edit draft | draft, window open | false |
| TC-F215-09 | User PUT month window | role User + month open | middleware next |
| TC-F215-10 | User PUT cả hai khóa | leave+month closed | 403 |

## Tiêu chí hoàn thành (Definition of Done)

- [ ] `design.md` và `implementation-plan.md` đã cập nhật
- [ ] Code + TC-F215-* pass
- [ ] Không phá F-212 / F-214
