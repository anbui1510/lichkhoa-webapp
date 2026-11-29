# Design — F-219: Audit + month snapshots

## Tổng quan

```mermaid
flowchart LR
  edit[Sửa_ô_tháng] --> audit[auditEvents]
  publish[Public_Unpublish_Lock] --> audit
  publish --> snap[monthSnapshots]
  restore[Restore] --> pre[pre_restore snap]
  pre --> apply[Ghi_đè_monthGrid]
  apply --> audit
```

## Thành phần

| Layer | Module | Trách nhiệm |
|-------|--------|-------------|
| Logic | `src/logic/auditLog.js` | append + filter |
| Logic | `src/logic/monthSnapshots.js` | create/rotate/restore |
| Persist | `sheetStore/audit.js`, `snapshots.js`, `bundle.js` | tab Audit / MonthSnapshots |
| Bridge | `Code.gs` | tab admin-only |
| UI | `MonthAuditPanel.jsx` | lọc + restore (shadcn Dialog) |
| App | `App.jsx` | wire events |

## Mô hình

```js
auditEvent = { id, at, by, action, scope, monthKey, cellKey?, before?, after?, note? }
monthSnapshot = { id, at, by, monthKey, reason, payload: { monthGrid, monthRoles, monthColumnOrder, monthColumnTitles, monthPublishStatus } }
```

Store root: `auditEvents[]`, `monthSnapshots[]`.

## Bảo mật

- Pull/push Audit + MonthSnapshots: chỉ `actor.kind === 'admin'` (Mod/Admin trên NhanSu).
- UI panel chỉ hiện khi `canManagePublish`.
