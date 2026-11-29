import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyWeekGrid, weekGridHasContent } from '../src/logic/schedulerEngine.js';
import {
  CLOUD_META_KEY,
  EDIT_QUIET_MS,
  hasPendingSheetEdits,
  isEditQuietPeriod,
} from '../src/logic/pendingSheetEdits.js';

function withMetaStorage(run) {
  const prev = globalThis.localStorage;
  const bag = new Map();
  globalThis.localStorage = {
    getItem: (key) => (bag.has(key) ? bag.get(key) : null),
    setItem: (key, value) => { bag.set(key, String(value)); },
    removeItem: (key) => { bag.delete(key); },
  };
  try {
    run();
  } finally {
    globalThis.localStorage = prev;
  }
}

test('TC-F201-14: weekGridHasContent false trên lưới trống', () => {
  const grid = emptyWeekGrid([{ shortName: 'A' }, { shortName: 'B' }], ['S', 'C']);
  assert.equal(weekGridHasContent(grid), false);
  assert.equal(weekGridHasContent({}), false);
  assert.equal(weekGridHasContent(null), false);
});

test('TC-F201-15: weekGridHasContent true khi có mã task (bỏ qua note)', () => {
  const grid = emptyWeekGrid([{ shortName: 'A' }], ['S', 'C']);
  grid.A.note = 'ghi chú thôi';
  assert.equal(weekGridHasContent(grid), false);
  grid.A[0] = { ...grid.A[0], S: 'SN' };
  assert.equal(weekGridHasContent(grid), true);
});

test('TC-F201-16: weekGridAt tham gia quiet / pending push', () => {
  withMetaStorage(() => {
    localStorage.setItem(CLOUD_META_KEY, JSON.stringify({ weekGridAt: Date.now() }));
    assert.equal(isEditQuietPeriod(), true);
    assert.equal(hasPendingSheetEdits(), true);
    localStorage.setItem(CLOUD_META_KEY, JSON.stringify({ weekGridAt: Date.now() - EDIT_QUIET_MS - 1000 }));
    assert.equal(isEditQuietPeriod(), false);
    assert.equal(hasPendingSheetEdits(), true);
  });
});
