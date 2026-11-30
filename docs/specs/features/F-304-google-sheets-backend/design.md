# Design — F-304 Google Sheets backend

## Kiến trúc

```
SPA → POST /api/sheet-bridge (Pages Function / Vite proxy)
         → Apps Script Web App → Spreadsheet tabs
         ↓
    sheetStore import/export ↔ LICHKHOA_DATA_STORE_V1 (cache localStorage)
         ↓
    F-301 access.js (actor từ NhanSu + email Google)
```

Fallback (dev / thiếu Function): `sheetBridge` gọi thẳng `VITE_SHEET_BRIDGE_URL` khi proxy trả 404/405.

### Bridge fetch (BR-304-45…49)

- `functions/api/sheet-bridge.js`: proxy server-side → `SHEET_BRIDGE_URL` / `VITE_SHEET_BRIDGE_URL` (tránh CORS browser).
- `bridgeRetry.js` + `bridgeQueue.js` + `sheetBridge`: queue tuần tự, retry mạng / 429|502|503 (backoff dài), `AbortSignal` khi logout.
- `useSheetSync`: F5 cache fresh (&lt;15p) → không gọi bridge ngay; push/pull nền fail mạng **không** banner đỏ; chỉ announce khi bấm Đồng bộ.

## Tab Sheet (hàng 1 = header)

### `_meta` (cột A=key, B=value)

`schemaVersion`, `updatedAt`, `activeDeptId`, `deptName`, `deptCode`, `customCategories` (JSON `[{key,label}]` — F-218 nhóm nghiệp vụ custom)

### `NhanSu`

`id`, `name`, `shortName`, `title`, `dutyQuota`, `buBalance`, `phepBalance`, `email`, `loginEmail`, `position`, `deptId`, `deptLabel`, `accessRole`, `studyFrom`, `studyTo`, `showInWeek`, `access_week`, `access_month`, `access_leave`, `access_study`, `access_calendar`, `access_dashboard`, `access_staff`, `access_tasks`, `taskDutiesJson` (JSON ghim ca theo task — StaffManager)

### `Task`

`id`, `code`, `name`, `category`, `session`, `scope`, `description`, `bgColor`, `textColor`, `blocker`, `delta`, `dutyRole`, `encodeDuty`, `buRt`, `buVg`, `deltaRt`, `deltaVg`, `triggerRT`, `ownersJson`, `ownerOrderJson`, `fixedDaysJson`, `fixedSlotsJson`, `locksJson`, `display`, `warn`, `rotate`, `categoryLabel`

(`display` / `warn` / `rotate` / `categoryLabel` — F-218; Sheet cũ thiếu cột vẫn import được.)

### `LichNghi` / `LichHoc`

`id`, `staffId`, `shortName`, `fromDate`, `toDate`, `note`, `type`, `payloadJson` (leave); `id`, `staffId`, `shortName`, `fromDate`, `toDate`, `note`, `payloadJson` (study). `payloadJson` = sessions/repeat/…; tab cũ thiếu cột vẫn đọc được.

### `LichTuan`

`recordType`, `sheetId`, `sheetName`, `startDate`, `weekStart`, `staffId`, `dayIndex`, `slot`, `value`

- `recordType=sheet_meta`: các cột meta cho workbook tuần
- `recordType=week_cell`: ô lịch (slot = S|R|C|T)

### `LichThang`

`recordType`, `sheetId`, `monthKey`, `field`, `key`, `value`

- `field=month_cell` → key = cellKey trong `monthGrid`
- `field=meta` → monthColumnOrder, monthRoles (JSON string in value)

### `Dashboard`

`metric`, `staffId`, `label`, `value`, `updatedAt` (snapshot MVP)

## Map tab ↔ F-301

| Tab | access tab id |
|-----|----------------|
| LichTuan | week |
| LichThang | month |
| LichNghi | leave |
| LichHoc | study |
| NhanSu | staff |
| Task | tasks |
| Dashboard | dashboard |

## AuthZ (Apps Script)

1. Verify `idToken` qua `https://oauth2.googleapis.com/tokeninfo?id_token=`
2. Đọc `NhanSu`, match `loginEmail` hoặc `email` (lowercase)
3. `push`: lọc tab theo `canEdit` (script mirror F-301 rules đơn giản)

## Bootstrap (khoa mới)

- `isNhanSuEmpty`: không có dòng data với cột `id`
- `getProfile`: nếu empty → `{ bootstrapEligible: true, email, updatedAt }`
- `bootstrap`: POST tabs (giống push) + ghi `_meta`; từ chối 409 nếu đã có nhân sự
- FE: dialog “Thiết lập khoa” → `exportStoreToTabs` (admin `loginEmail` = Gmail đăng nhập)

## Đồng bộ FE (eventual)

- App → Sheet: debounce push qua `saveStore` (payload luôn lấy `storeRef.current` lúc fire)
- Sheet → App: pull sau login/đổi sổ, `visibilitychange`, interval ~45s, nút sync
- Trước push: nếu `_meta.updatedAt` remote > local **và không** có mark sửa local (`staffAt` / `roomTableAt` / …) → `skipped_remote_newer` + pull; nếu đang có mark → **vẫn push**
- Sau sửa NhanSu / Phân công bệnh phòng / hàng task tuần (`cathRoles`) / Task: `markStaffEdit` / `markRoomTableEdit` / `markMonthLayoutEdit` / `markTaskEdit`; ~8s quiet không pull định kỳ; pull (kể cả force) merge giữ staff/`roomTable`/`tasks`/`cathRoles`+`cathGrid`/leave local trong TTL 30p; **không** clear mark ngay sau push
- LichTuan: `room_meta` + `cath_meta` (JSON); LichNghi export luôn ghi đủ staffId/shortName
- Bridge `push`: trả `written[]` / `skipped[]`; chỉ `touchMetaUpdatedAt_` khi ghi được ≥1 tab
- **View cursor** (tuần `startDate`, `monthKey`, `leaveMonthKey`, `studyMonthKey`): luôn giữ bản cục bộ khi pull (kể cả force); tab mới / F5 → mặc định hiện tại (`viewSessionCursors.js`). `startDate`/`studyFrom`/`studyTo` từ Sheet chuẩn hoá `YYYY-MM-DD` (Asia/Bangkok) — không để ISO `T17:00Z` làm `normalizeWeekStartIso` nhảy về tuần hiện tại.

