/**
 * F-219 — nhật ký sự kiện lịch (append-only trên store / tab Audit).
 */

export function makeAuditId(now = new Date()) {
  return `aud_${now.getTime()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * @param {object[]} events
 * @param {object} entry
 */
export function appendAuditEvent(events, entry) {
  const list = Array.isArray(events) ? events.slice() : [];
  list.push({
    id: entry.id || makeAuditId(),
    at: entry.at || new Date().toISOString(),
    by: entry.by || '',
    action: entry.action || '',
    scope: entry.scope || 'month',
    monthKey: entry.monthKey || '',
    cellKey: entry.cellKey || '',
    before: entry.before ?? '',
    after: entry.after ?? '',
    note: entry.note || '',
  });
  return list;
}

/**
 * @param {object[]} events
 * @param {{ monthKey?: string, by?: string, action?: string, fromAt?: string, toAt?: string }} filters
 */
export function filterAuditEvents(events, filters = {}) {
  const list = Array.isArray(events) ? events : [];
  const monthKey = String(filters.monthKey || '').trim();
  const by = String(filters.by || '').trim().toLowerCase();
  const action = String(filters.action || '').trim();
  const fromMs = filters.fromAt ? Date.parse(filters.fromAt) : NaN;
  const toMs = filters.toAt ? Date.parse(filters.toAt) : NaN;

  return list.filter((ev) => {
    if (monthKey && String(ev.monthKey || '') !== monthKey) return false;
    if (by && !String(ev.by || '').toLowerCase().includes(by)) return false;
    if (action && String(ev.action || '') !== action) return false;
    const atMs = Date.parse(ev.at || '');
    if (Number.isFinite(fromMs) && (!(Number.isFinite(atMs)) || atMs < fromMs)) return false;
    if (Number.isFinite(toMs) && (!(Number.isFinite(atMs)) || atMs > toMs)) return false;
    return true;
  }).slice().reverse();
}
