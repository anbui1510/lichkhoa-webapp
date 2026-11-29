/**
 * F-219 — snapshot lưới tháng + khôi phục (giữ ≤ MAX_PER_MONTH bản / monthKey).
 */

export const MAX_SNAPSHOTS_PER_MONTH = 20;

export function makeSnapshotId(now = new Date()) {
  return `snap_${now.getTime()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function extractMonthPayload(sheet) {
  return {
    monthGrid: { ...(sheet?.monthGrid || {}) },
    monthRoles: Array.isArray(sheet?.monthRoles) ? sheet.monthRoles.map((r) => ({ ...r })) : [],
    monthColumnOrder: sheet?.monthColumnOrder ?? null,
    monthColumnTitles: { ...(sheet?.monthColumnTitles || {}) },
    monthPublishStatus: sheet?.monthPublishStatus || '',
    monthPublishByKey: { ...(sheet?.monthPublishByKey || {}) },
  };
}

/**
 * @param {object[]} snapshots
 * @param {object} sheet
 * @param {{ by?: string, reason?: string, monthKey?: string, at?: string }} meta
 */
export function createMonthSnapshot(snapshots, sheet, meta = {}) {
  const monthKey = String(meta.monthKey || sheet?.monthKey || '').trim();
  const list = Array.isArray(snapshots) ? snapshots.slice() : [];
  list.push({
    id: meta.id || makeSnapshotId(),
    at: meta.at || new Date().toISOString(),
    by: meta.by || '',
    monthKey,
    reason: meta.reason || 'manual',
    payload: extractMonthPayload(sheet),
  });
  return rotateMonthSnapshots(list, monthKey);
}

export function rotateMonthSnapshots(snapshots, monthKey, max = MAX_SNAPSHOTS_PER_MONTH) {
  const key = String(monthKey || '').trim();
  const list = Array.isArray(snapshots) ? snapshots.slice() : [];
  if (!key) return list;
  const forKey = list.filter((s) => String(s.monthKey || '') === key);
  if (forKey.length <= max) return list;
  const dropIds = new Set(
    forKey
      .slice()
      .sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))
      .slice(0, forKey.length - max)
      .map((s) => s.id)
  );
  return list.filter((s) => !dropIds.has(s.id));
}

export function listMonthSnapshots(snapshots, monthKey) {
  const key = String(monthKey || '').trim();
  return (Array.isArray(snapshots) ? snapshots : [])
    .filter((s) => !key || String(s.monthKey || '') === key)
    .slice()
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}

/**
 * @returns {{ sheet: object, snapshots: object[] }}
 */
export function restoreMonthSnapshot(sheet, snapshots, snapshotId, meta = {}) {
  const list = Array.isArray(snapshots) ? snapshots : [];
  const snap = list.find((s) => s.id === snapshotId);
  if (!snap?.payload) {
    return { sheet, snapshots: list };
  }
  const withPre = createMonthSnapshot(list, sheet, {
    by: meta.by || '',
    reason: 'pre_restore',
    monthKey: sheet?.monthKey || snap.monthKey,
  });
  const p = snap.payload;
  const nextSheet = {
    ...sheet,
    monthGrid: { ...(p.monthGrid || {}) },
    monthRoles: Array.isArray(p.monthRoles) ? p.monthRoles.map((r) => ({ ...r })) : (sheet.monthRoles || []),
    monthColumnOrder: p.monthColumnOrder ?? sheet.monthColumnOrder,
    monthColumnTitles: { ...(p.monthColumnTitles || {}) },
    monthPublishStatus: p.monthPublishStatus || sheet.monthPublishStatus,
    monthPublishByKey: {
      ...(sheet.monthPublishByKey || {}),
      ...(p.monthPublishByKey || {}),
    },
  };
  return { sheet: nextSheet, snapshots: withPre };
}
