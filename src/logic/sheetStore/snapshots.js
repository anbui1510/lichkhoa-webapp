import { SNAPSHOT_HEADERS } from './constants.js';
import { asArray, objectsToRows, parseJsonCell, rowsToObjects } from './tableUtils.js';

export function importSnapshotRows(rows) {
  return rowsToObjects(rows, SNAPSHOT_HEADERS).map((row) => ({
    id: String(row.id || '').trim(),
    at: String(row.at || '').trim(),
    by: String(row.by || '').trim(),
    monthKey: String(row.monthKey || '').trim(),
    reason: String(row.reason || '').trim(),
    payload: parseJsonCell(row.payloadJson, {}),
  })).filter((s) => s.id);
}

export function exportSnapshotRows(snapshots) {
  const objects = asArray(snapshots).map((s) => ({
    id: s.id || '',
    at: s.at || '',
    by: s.by || '',
    monthKey: s.monthKey || '',
    reason: s.reason || '',
    payloadJson: JSON.stringify(s.payload || {}),
  }));
  return objectsToRows(objects, SNAPSHOT_HEADERS);
}
