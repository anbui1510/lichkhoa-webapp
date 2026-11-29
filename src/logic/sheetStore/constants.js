/** F-304 — tên tab trên Google Spreadsheet (1 file / khoa). */
export const SHEET_TABS = {
  META: '_meta',
  NHAN_SU: 'NhanSu',
  TASK: 'Task',
  LICH_TUAN: 'LichTuan',
  LICH_THANG: 'LichThang',
  LICH_NGHI: 'LichNghi',
  LICH_HOC: 'LichHoc',
  DASHBOARD: 'Dashboard',
  AUDIT: 'Audit',
  MONTH_SNAPSHOTS: 'MonthSnapshots',
};

export const REQUIRED_TABS = [
  SHEET_TABS.META,
  SHEET_TABS.NHAN_SU,
  SHEET_TABS.TASK,
  SHEET_TABS.LICH_TUAN,
  SHEET_TABS.LICH_THANG,
];

export const TAB_ACCESS_ID = {
  [SHEET_TABS.NHAN_SU]: 'staff',
  [SHEET_TABS.TASK]: 'tasks',
  [SHEET_TABS.LICH_TUAN]: 'week',
  [SHEET_TABS.LICH_THANG]: 'month',
  [SHEET_TABS.LICH_NGHI]: 'leave',
  [SHEET_TABS.LICH_HOC]: 'study',
  [SHEET_TABS.DASHBOARD]: 'dashboard',
};

export const SCHEMA_VERSION = 1;

export const NHAN_SU_HEADERS = [
  'id', 'name', 'shortName', 'title', 'dutyQuota', 'buBalance', 'phepBalance',
  'email', 'loginEmail', 'position', 'deptId', 'deptLabel', 'accessRole',
  'studyFrom', 'studyTo', 'showInWeek',
  'access_week', 'access_month', 'access_leave', 'access_study',
  'access_calendar', 'access_dashboard', 'access_staff', 'access_tasks',
  // Ghim ca theo task trên hồ sơ BS (StaffManager) — trước thiếu → mất sau F5
  'taskDutiesJson',
];

export const TASK_HEADERS = [
  'id', 'code', 'name', 'category', 'session', 'scope', 'description',
  'bgColor', 'textColor', 'blocker', 'delta', 'dutyRole', 'encodeDuty',
  'buRt', 'buVg', 'deltaRt', 'deltaVg', 'triggerRT',
  'ownersJson', 'ownerOrderJson', 'fixedDaysJson', 'fixedSlotsJson', 'locksJson',
  // Hiển thị (week/lower/both), cảnh báo, xoay vòng, nhãn nhóm — trước thiếu → mất sau F5/Sheet
  'display', 'warn', 'rotate', 'categoryLabel',
];

export const LEAVE_HEADERS = ['id', 'staffId', 'shortName', 'fromDate', 'toDate', 'note', 'type', 'payloadJson'];
export const STUDY_HEADERS = ['id', 'staffId', 'shortName', 'fromDate', 'toDate', 'note', 'payloadJson'];

export const WEEK_HEADERS = [
  'recordType', 'sheetId', 'sheetName', 'startDate', 'weekStart', 'staffId', 'dayIndex', 'slot', 'value',
];

export const MONTH_HEADERS = ['recordType', 'sheetId', 'monthKey', 'field', 'key', 'value'];

/** F-219 */
export const AUDIT_HEADERS = [
  'id', 'at', 'by', 'action', 'scope', 'monthKey', 'cellKey', 'before', 'after', 'note',
];

export const SNAPSHOT_HEADERS = [
  'id', 'at', 'by', 'monthKey', 'reason', 'payloadJson',
];
