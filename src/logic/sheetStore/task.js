import { DEFAULT_CATEGORIES } from '../../store/constants.js';
import { TASK_HEADERS } from './constants.js';
import {
  asArray,
  boolCell,
  numCell,
  objectsToRows,
  parseJsonArrayCell,
  parseJsonCell,
  rowsToObjects,
} from './tableUtils.js';

const BUILTIN_CATEGORY_KEYS = new Set(DEFAULT_CATEGORIES.map((c) => c.key));

function builtinCategoryLabel(key) {
  return DEFAULT_CATEGORIES.find((c) => c.key === key)?.label || '';
}

/** TC-F304-03 / F-218 */
export function parseTaskDisplay(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'week' || raw === 'lower' || raw === 'both') return raw;
  return 'both';
}

export function taskCategoryLabel(task) {
  const saved = String(task?.categoryLabel || '').trim();
  if (saved) return saved;
  return builtinCategoryLabel(task?.category);
}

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
    display: parseTaskDisplay(row.display),
    warn: row.warn === '' || row.warn == null ? true : boolCell(row.warn),
    rotate: boolCell(row.rotate),
    categoryLabel: String(row.categoryLabel || '').trim(),
  })).filter((t) => t.id);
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
    display: parseTaskDisplay(t.display),
    warn: t.warn === false ? 'false' : 'true',
    rotate: t.rotate ? 'true' : 'false',
    categoryLabel: taskCategoryLabel(t),
  }));
  return objectsToRows(objects, TASK_HEADERS);
}

export function exportCustomCategoriesJson(list) {
  return JSON.stringify(
    asArray(list)
      .map((c) => ({
        key: String(c?.key || '').trim(),
        label: String(c?.label || '').trim(),
      }))
      .filter((c) => c.key && !BUILTIN_CATEGORY_KEYS.has(c.key)),
  );
}

export function categoriesFromTasks(tasks) {
  const byKey = new Map();
  asArray(tasks).forEach((t) => {
    const key = String(t?.category || '').trim();
    if (!key || BUILTIN_CATEGORY_KEYS.has(key)) return;
    const label = String(t?.categoryLabel || '').trim() || key;
    if (!byKey.has(key)) byKey.set(key, { key, label });
  });
  return [...byKey.values()];
}

/** F-218 — `_meta.customCategories` + nhãn trên dòng Task. */
export function importCustomCategories(metaValue, tasks, fallback = []) {
  const raw = String(metaValue ?? '').trim();
  const fromMeta = raw
    ? asArray(parseJsonCell(raw, []))
    : asArray(fallback);
  const cleaned = fromMeta
    .map((c) => ({
      key: String(c?.key || '').trim(),
      label: String(c?.label || '').trim(),
    }))
    .filter((c) => c.key && !BUILTIN_CATEGORY_KEYS.has(c.key));
  const byKey = new Map(
    cleaned.map((c) => [c.key, { key: c.key, label: c.label || c.key }]),
  );
  categoriesFromTasks(tasks).forEach((c) => {
    const prev = byKey.get(c.key);
    if (!prev) byKey.set(c.key, c);
    else if (!prev.label) byKey.set(c.key, c);
  });
  return [...byKey.values()];
}
