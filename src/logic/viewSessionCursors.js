import { mondayOf } from './monthSchedule.js';
import { emptyWeekGrid } from './schedulerEngine.js';
import { normalizeWeekStartIso } from './weekStartNormalize.js';

const VIEW_TAB_KEY = 'LICHKHOA_VIEW_TAB';

/** F5 hoặc tab mới → mặc định tuần/tháng hiện tại. */
export function shouldResetViewOnLoad() {
  if (typeof window === 'undefined' || typeof performance === 'undefined') return false;
  const nav = performance.getEntriesByType('navigation')[0];
  if (nav?.type === 'reload') return true;
  if (!sessionStorage.getItem(VIEW_TAB_KEY)) return true;
  return false;
}

export function markViewSessionStarted() {
  try {
    sessionStorage.setItem(VIEW_TAB_KEY, String(Date.now()));
  } catch {
    /* private mode */
  }
}

function weekSnapshot(sh) {
  return {
    grid: sh.grid,
    warnings: sh.warnings || [],
    roomWarnings: sh.roomWarnings || [],
    buGrants: sh.buGrants || {},
    buPosted: sh.buPosted || {},
    leaveCuts: sh.leaveCuts || { bu: {}, phep: {} },
    publishStatus: sh.publishStatus || 'published',
  };
}

/**
 * F5: nhảy về tuần hiện tại và load đúng weeks[monday] (giống openWeek),
 * không để grid tuần cũ gắn nhầm startDate mới.
 */
export function resetActiveSheetView(store) {
  if (!store?.sheetsByDept) return store;
  const deptId = store.activeDeptId || store.departments?.[0]?.id;
  const dept = store.sheetsByDept[deptId];
  if (!dept?.sheets?.length) return store;
  const sheetId = dept.activeSheetId || dept.sheets[0]?.id;
  const weekStart = mondayOf(new Date());
  const staff = store.departments?.find((d) => d.id === deptId)?.staff || [];
  const sheets = dept.sheets.map((sh) => {
    if (sh.id !== sheetId) return sh;
    const clearCursors = (next) => {
      const out = { ...next };
      delete out.monthKey;
      delete out.leaveMonthKey;
      delete out.studyMonthKey;
      return out;
    };
    if (normalizeWeekStartIso(sh.startDate) === normalizeWeekStartIso(weekStart)) {
      return clearCursors(sh);
    }
    const weeks = { ...(sh.weeks || {}) };
    if (sh.startDate) weeks[sh.startDate] = weekSnapshot(sh);
    const saved = weeks[weekStart];
    const fresh = !saved;
    return clearCursors({
      ...sh,
      weeks,
      startDate: weekStart,
      ...(saved || {
        grid: emptyWeekGrid(staff, sh.daySessions),
        warnings: [],
        roomWarnings: [],
        buGrants: {},
        buPosted: {},
        leaveCuts: { bu: {}, phep: {} },
        publishStatus: 'draft',
      }),
      buGrants: fresh ? {} : (saved.buGrants || {}),
      buPosted: fresh || !Object.prototype.hasOwnProperty.call(saved, 'buPosted')
        ? (fresh ? {} : undefined)
        : (saved.buPosted || {}),
      leaveCuts: (saved && saved.leaveCuts) || { bu: {}, phep: {} },
      publishStatus: fresh ? 'draft' : (saved.publishStatus || sh.publishStatus || 'published'),
    });
  });
  return {
    ...store,
    sheetsByDept: {
      ...store.sheetsByDept,
      [deptId]: { ...dept, sheets },
    },
  };
}
