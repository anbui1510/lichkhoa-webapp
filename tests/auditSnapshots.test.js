import test from 'node:test';
import assert from 'node:assert/strict';
import { appendAuditEvent, filterAuditEvents } from '../src/logic/auditLog.js';
import {
  MAX_SNAPSHOTS_PER_MONTH,
  createMonthSnapshot,
  restoreMonthSnapshot,
  rotateMonthSnapshots,
} from '../src/logic/monthSnapshots.js';
import { exportAuditRows, importAuditRows } from '../src/logic/sheetStore/audit.js';
import { exportSnapshotRows, importSnapshotRows } from '../src/logic/sheetStore/snapshots.js';

test('TC-F219-01 appendAuditEvent', () => {
  const next = appendAuditEvent([], {
    by: 'a@x.com',
    action: 'edit_month_cell',
    monthKey: '2026-04',
    cellKey: '2026-04-01|r|S',
    before: 'A',
    after: 'B',
  });
  assert.equal(next.length, 1);
  assert.equal(next[0].action, 'edit_month_cell');
  assert.equal(next[0].after, 'B');
  assert.ok(next[0].id);
});

test('TC-F219-02 filterAuditEvents', () => {
  const events = appendAuditEvent(
    appendAuditEvent([], { by: 'a@x.com', action: 'publish_month', monthKey: '2026-04' }),
    { by: 'b@x.com', action: 'edit_month_cell', monthKey: '2026-05' }
  );
  assert.equal(filterAuditEvents(events, { monthKey: '2026-04' }).length, 1);
  assert.equal(filterAuditEvents(events, { by: 'b@' }).length, 1);
});

test('TC-F219-03 createMonthSnapshot', () => {
  const sheet = {
    monthKey: '2026-04',
    monthGrid: { '2026-04-01|r|S': 'An' },
    monthRoles: [{ key: 'r', label: 'TT' }],
  };
  const snaps = createMonthSnapshot([], sheet, { by: 'mod', reason: 'publish' });
  assert.equal(snaps.length, 1);
  assert.equal(snaps[0].reason, 'publish');
  assert.equal(snaps[0].payload.monthGrid['2026-04-01|r|S'], 'An');
});

test('TC-F219-04 rotate >20', () => {
  let snaps = [];
  const sheet = { monthKey: '2026-04', monthGrid: {} };
  for (let i = 0; i < MAX_SNAPSHOTS_PER_MONTH + 5; i += 1) {
    snaps = createMonthSnapshot(snaps, sheet, {
      by: 'mod',
      reason: 'manual',
      at: new Date(2026, 0, 1, 0, i).toISOString(),
    });
  }
  const forMonth = snaps.filter((s) => s.monthKey === '2026-04');
  assert.equal(forMonth.length, MAX_SNAPSHOTS_PER_MONTH);
  assert.equal(rotateMonthSnapshots(snaps, '2026-04').filter((s) => s.monthKey === '2026-04').length, MAX_SNAPSHOTS_PER_MONTH);
});

test('TC-F219-05 restoreMonthSnapshot', () => {
  const sheet = {
    monthKey: '2026-04',
    monthGrid: { '2026-04-01|r|S': 'Now' },
    monthRoles: [],
  };
  let snaps = createMonthSnapshot([], {
    ...sheet,
    monthGrid: { '2026-04-01|r|S': 'Old' },
  }, { by: 'mod', reason: 'publish', id: 'snap_old' });
  const { sheet: restored, snapshots } = restoreMonthSnapshot(sheet, snaps, 'snap_old', { by: 'mod' });
  assert.equal(restored.monthGrid['2026-04-01|r|S'], 'Old');
  assert.ok(snapshots.some((s) => s.reason === 'pre_restore'));
});

test('audit + snapshot sheet round-trip', () => {
  const events = appendAuditEvent([], { id: 'a1', at: '2026-01-01T00:00:00.000Z', by: 'x', action: 'lock_month', monthKey: '2026-04' });
  const back = importAuditRows(exportAuditRows(events));
  assert.equal(back[0].action, 'lock_month');

  const snaps = createMonthSnapshot([], { monthKey: '2026-04', monthGrid: { k: 'v' } }, { id: 's1', by: 'm', reason: 'lock' });
  const snapBack = importSnapshotRows(exportSnapshotRows(snaps));
  assert.equal(snapBack[0].payload.monthGrid.k, 'v');
});
