import { TASK_HEADERS } from './constants.js';
import { asArray, boolCell, numCell, objectsToRows, parseJsonArrayCell, rowsToObjects } from './tableUtils.js';

/** TC-F304-03 */
export function importTaskRows(rows) {
  const objs = rowsToObjects(rows, TASK_HEADERS);
  return objs.map((row) => ({
    id: String(row.id || '').trim(),
    code: String(row.code || '').trim(),
    name: String(row.name || '').trim(),
    category: String(row.category || '').trim(),
    session: String(row.session || '').trim(),
    scope: String(row.scope || 'week').trim(),
    description: String(row.description || '').trim(),
    bgColor: String(row.bgColor || '').trim(),
    textColor: String(row.textColor || '').trim(),
    blocker: boolCell(row.blocker),
    delta: numCell(row.delta, 0),
    dutyRole: String(row.dutyRole || '').trim(),
    encodeDuty: boolCell(row.encodeDuty),
    buRt: boolCell(row.buRt),
    buVg: boolCell(row.buVg),
    deltaRt: numCell(row.deltaRt, 0),
    deltaVg: numCell(row.deltaVg, 0),
    triggerRT: boolCell(row.triggerRT),
    owners: parseJsonArrayCell(row.ownersJson, []),
    ownerOrder: parseJsonArrayCell(row.ownerOrderJson, []),
    fixedDays: parseJsonArrayCell(row.fixedDaysJson, []),
    fixedSlots: parseJsonArrayCell(row.fixedSlotsJson, []),
    locks: parseJsonArrayCell(row.locksJson, []),
    display: normalizeTaskDisplay(row.display),
    warn: row.warn === '' || row.warn == null ? true : boolCell(row.warn),
    rotate: boolCell(row.rotate),
  })).filter((t) => t.id);
}

function normalizeTaskDisplay(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'week' || raw === 'lower' || raw === 'both') return raw;
  return 'both';
}

export function exportTaskRows(tasks) {
  const objects = asArray(tasks).map((t) => ({
    id: t.id,
    code: t.code,
    name: t.name,
    category: t.category,
    session: t.session,
    scope: t.scope || 'week',
    description: t.description || '',
    bgColor: t.bgColor || '',
    textColor: t.textColor || '',
    blocker: t.blocker ? 'true' : 'false',
    delta: t.delta ?? 0,
    dutyRole: t.dutyRole || '',
    encodeDuty: t.encodeDuty ? 'true' : 'false',
    buRt: t.buRt ? 'true' : 'false',
    buVg: t.buVg ? 'true' : 'false',
    deltaRt: t.deltaRt ?? 0,
    deltaVg: t.deltaVg ?? 0,
    triggerRT: t.triggerRT ? 'true' : 'false',
    ownersJson: JSON.stringify(t.owners || []),
    ownerOrderJson: JSON.stringify(t.ownerOrder || []),
    fixedDaysJson: JSON.stringify(t.fixedDays || []),
    fixedSlotsJson: JSON.stringify(t.fixedSlots || []),
    locksJson: JSON.stringify(t.locks || []),
    display: normalizeTaskDisplay(t.display),
    warn: t.warn === false ? 'false' : 'true',
    rotate: t.rotate ? 'true' : 'false',
  }));
  return objectsToRows(objects, TASK_HEADERS);
}
