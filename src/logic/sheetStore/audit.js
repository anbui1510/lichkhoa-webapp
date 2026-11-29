import { AUDIT_HEADERS } from './constants.js';
import { asArray, objectsToRows, rowsToObjects } from './tableUtils.js';

export function importAuditRows(rows) {
  return rowsToObjects(rows, AUDIT_HEADERS).map((row) => ({
    id: String(row.id || '').trim(),
    at: String(row.at || '').trim(),
    by: String(row.by || '').trim(),
    action: String(row.action || '').trim(),
    scope: String(row.scope || 'month').trim() || 'month',
    monthKey: String(row.monthKey || '').trim(),
    cellKey: String(row.cellKey || '').trim(),
    before: row.before ?? '',
    after: row.after ?? '',
    note: String(row.note || '').trim(),
  })).filter((e) => e.id || e.at);
}

export function exportAuditRows(events) {
  const objects = asArray(events).map((e) => ({
    id: e.id || '',
    at: e.at || '',
    by: e.by || '',
    action: e.action || '',
    scope: e.scope || 'month',
    monthKey: e.monthKey || '',
    cellKey: e.cellKey || '',
    before: e.before ?? '',
    after: e.after ?? '',
    note: e.note || '',
  }));
  return objectsToRows(objects, AUDIT_HEADERS);
}
