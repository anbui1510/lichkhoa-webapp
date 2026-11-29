import { SCHEMA_VERSION, SHEET_TABS } from './constants.js';
import { asArray } from './tableUtils.js';
import { normalizeStore } from '../../store/dbStore.js';
import { exportLeaveRows, exportStudyRows, importLeaveRows, importStudyRows } from './entries.js';
import { mergeLeavePreferIdentity } from '../leavePullMerge.js';
import { applyMonthToSheet, exportMonthRows, importMonthRows } from './month.js';
import { exportNhanSuRows, importNhanSuRows } from './nhanSu.js';
import {
  exportCustomCategoriesJson,
  exportTaskRows,
  importCustomCategories,
  importTaskRows,
} from './task.js';
import { metaObjectToRows, metaRowsToObject } from './tableUtils.js';
import { exportWeekRows, importWeekRows } from './week.js';
import { exportAuditRows, importAuditRows } from './audit.js';
import { exportSnapshotRows, importSnapshotRows } from './snapshots.js';

/**
 * @param {Record<string, string[][]>} tabs — tên tab → values (含 header)
 * @param {object} baseStore — store hiện tại (giữ dept id / sheets phụ nếu thiếu tab)
 */
export function importTabsToStore(tabs, baseStore = null) {
  const meta = metaRowsToObject(tabs[SHEET_TABS.META] || []);
  const staff = importNhanSuRows(tabs[SHEET_TABS.NHAN_SU] || []);
  const tasks = importTaskRows(tabs[SHEET_TABS.TASK] || []);
  const leaveEntries = importLeaveRows(tabs[SHEET_TABS.LICH_NGHI] || [], staff);
  const studyEntries = importStudyRows(tabs[SHEET_TABS.LICH_HOC] || [], staff);
  const weekBlock = importWeekRows(tabs[SHEET_TABS.LICH_TUAN] || []);
  const monthBySheet = importMonthRows(tabs[SHEET_TABS.LICH_THANG] || []);
  const auditEvents = importAuditRows(tabs[SHEET_TABS.AUDIT] || []);
  const monthSnapshots = importSnapshotRows(tabs[SHEET_TABS.MONTH_SNAPSHOTS] || []);

  const deptId = meta.activeDeptId || baseStore?.activeDeptId || 'dept_tim_mach';
  const prevDept = baseStore?.departments?.find((d) => d.id === deptId)
    || baseStore?.departments?.[0]
    || { id: deptId, name: meta.deptName || 'Khoa', code: meta.deptCode || 'DEPT', staff: [], tasks: [] };

  let sheets = weekBlock.sheets?.length ? weekBlock.sheets : (baseStore?.sheetsByDept?.[deptId]?.sheets || []);
  sheets = sheets.map((sh) => applyMonthToSheet(sh, monthBySheet.get(sh.id)));

  const resolvedTasks = tasks.length ? tasks : asArray(prevDept.tasks);
  const department = {
    ...prevDept,
    id: deptId,
    name: meta.deptName || prevDept.name,
    code: meta.deptCode || prevDept.code,
    staff: staff.length ? staff : prevDept.staff,
    tasks: resolvedTasks,
    customCategories: importCustomCategories(
      meta.customCategories,
      resolvedTasks,
      prevDept.customCategories,
    ),
    leaveEntries: leaveEntries.length
      ? mergeLeavePreferIdentity(leaveEntries, prevDept.leaveEntries)
      : asArray(prevDept.leaveEntries),
    studyEntries: studyEntries.length ? studyEntries : asArray(prevDept.studyEntries),
  };

  const sheetsByDept = {
    ...(baseStore?.sheetsByDept || {}),
    [deptId]: {
      activeSheetId: weekBlock.activeSheetId || baseStore?.sheetsByDept?.[deptId]?.activeSheetId || sheets[0]?.id,
      sheets,
    },
  };

  const merged = {
    ...(baseStore || {}),
    activeDeptId: deptId,
    departments: [department],
    sheetsByDept: { [deptId]: sheetsByDept[deptId] },
    auditEvents: auditEvents.length ? auditEvents : asArray(baseStore?.auditEvents),
    monthSnapshots: monthSnapshots.length ? monthSnapshots : asArray(baseStore?.monthSnapshots),
    _sheetMeta: { schemaVersion: SCHEMA_VERSION, updatedAt: meta.updatedAt || null },
  };
  return normalizeStore(merged);
}

export function exportStoreToTabs(store) {
  const safe = normalizeStore(store);
  const deptId = safe.activeDeptId || safe.departments?.[0]?.id;
  const dept = safe.departments?.find((d) => d.id === deptId) || safe.departments?.[0];
  const deptSheets = safe.sheetsByDept?.[deptId];

  const meta = {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    activeDeptId: deptId,
    deptName: dept?.name || '',
    deptCode: dept?.code || '',
    customCategories: exportCustomCategoriesJson(dept?.customCategories),
  };

  return {
    [SHEET_TABS.META]: metaObjectToRows(meta),
    [SHEET_TABS.NHAN_SU]: exportNhanSuRows(dept?.staff),
    [SHEET_TABS.TASK]: exportTaskRows(dept?.tasks),
    [SHEET_TABS.LICH_NGHI]: exportLeaveRows(dept?.leaveEntries, dept?.staff),
    [SHEET_TABS.LICH_HOC]: exportStudyRows(dept?.studyEntries, dept?.staff),
    [SHEET_TABS.LICH_TUAN]: exportWeekRows(deptSheets),
    [SHEET_TABS.LICH_THANG]: exportMonthRows(deptSheets),
    [SHEET_TABS.DASHBOARD]: [['metric', 'staffId', 'label', 'value', 'updatedAt']],
    [SHEET_TABS.AUDIT]: exportAuditRows(safe.auditEvents),
    [SHEET_TABS.MONTH_SNAPSHOTS]: exportSnapshotRows(safe.monthSnapshots),
  };
}
