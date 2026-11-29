# Design — F-215: Public / khóa tháng + User sửa

## Tổng quan

```mermaid
stateDiagram-v2
  [*] --> Draft: Tháng mới / Unpublish
  Draft --> Published: Mod_Admin Public
  Published --> Draft: Unpublish
  Published --> Locked: now >= monthLockAt
  Locked --> Published: Mod mở lại cửa sổ
```

| Giai đoạn | Mod/Admin | User |
|-----------|-----------|------|
| Draft | Xem + sửa | Mask trống |
| Published + cửa sổ mở | Sửa | Xem + sửa ô |
| Khóa | Sửa | Chỉ xem |

## Thành phần

| Layer | File / module | Trách nhiệm |
|-------|---------------|-------------|
| Logic | `src/logic/monthPublish.js` | status, mask, canUserEditMonth, audit stub |
| Logic | `src/logic/editWindows.js` | `isMonthWindowOpen` (đã có) |
| Persist | `src/logic/sheetStore/month.js` | meta `monthPublishStatus` |
| Server | `requireScheduleWrite.js` | User ghi khi leave **hoặc** month window mở |
| UI | `SheetToolbar.jsx`, `SheetView.jsx`, `MonthSheet.jsx` | Public/Unpublish, mask, readOnly |
| UI | `MonthLockHeaderControl.jsx` | Khóa tháng trên header |
| App | `App.jsx` | handlers + effective month edit |

## Luồng dữ liệu

1. Mod xếp tháng (draft) → User thấy banner “chưa công bố”, lưới mask.
2. Public → `monthPublishStatus=published` + audit stub + (P2) snapshot.
3. User sửa ô / kéo palette → lưu store → sync SoT (F-304 hoặc F-210).
4. Hết `monthLockAt` → User read-only; Mod sửa giúp.
5. Unpublish → draft lại; User mask.

## Mô hình dữ liệu

Trên sheet (cùng `monthKey`):

```js
{
  monthKey: '2026-04',
  monthPublishStatus: 'draft' | 'published', // thiếu = published (legacy)
  monthGrid: { ... },
  monthAuditLog: [{ at, by, action, monthKey, note }], // stub
}
```

F-304 `LichThang` meta row: `field=meta`, `key=monthPublishStatus`, `value=draft|published`.

## Lỗi & edge cases

| Tình huống | Xử lý |
|------------|--------|
| Sheet cũ không status | `published` — không ẩn lịch đang dùng |
| `monthLockAt` null | Cửa sổ mở |
| User `month:edit` mặc định (để F-304 push) | Effective sửa vẫn qua `canUserEditMonth` (published + cửa sổ); `month:view` cũng được sửa trong cửa sổ |
| Conflict LWW F-210 | Dialog reload sẵn có |

## Bảo mật / quyền

- Mod/Admin: luôn xem draft + sửa + Public/Unpublish + đổi khóa.
- User: mask draft; edit chỉ published + window open; PUT SoT khi leave **hoặc** month window (BR-215-09).
- Không workflow đề nghị/chấp nhận — mọi ô tháng cùng quyền edit trong cửa sổ.
