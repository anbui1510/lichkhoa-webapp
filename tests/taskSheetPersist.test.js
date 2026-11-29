import test from 'node:test';
import assert from 'node:assert/strict';
import { TASK_HEADERS } from '../src/logic/sheetStore/constants.js';
import {
  exportCustomCategoriesJson,
  exportTaskRows,
  importCustomCategories,
  importTaskRows,
} from '../src/logic/sheetStore/task.js';
import { metaObjectToRows, metaRowsToObject } from '../src/logic/sheetStore/tableUtils.js';
import { blankWeekSeparatorRow, WEEK_SPECIALTY_SECTION_LABEL } from '../src/logic/cathSchedule.js';
import { mergeTasksOnPull } from '../src/logic/tasksPullMerge.js';
import { assertCriticalSheetTabsWritten } from '../src/logic/sheetStore/assertCriticalSheetTabs.js';

const EDITOR_FIELDS = ['display', 'warn', 'rotate', 'categoryLabel'];

test('TC-F218-01: TASK_HEADERS gồm display, warn, rotate, categoryLabel', () => {
  EDITOR_FIELDS.forEach((col) => assert.ok(TASK_HEADERS.includes(col), col));
});

test('TC-F218-02: export/import giữ display=lower, warn=false, rotate, categoryLabel', () => {
  const tasks = [{
    id: 'task_tt',
    code: 'TT chính',
    name: 'Thông tim Chính',
    category: 'CUSTOM_tt',
    categoryLabel: 'Thủ thuật khoa',
    scope: 'month',
    display: 'lower',
    warn: false,
    rotate: true,
    owners: [],
    ownerOrder: [],
    fixedDays: [1, 2],
    fixedSlots: [{ day: 1, session: 'S' }],
    locks: ['bp'],
  }];
  const rows = exportTaskRows(tasks);
  const header = rows[0];
  EDITOR_FIELDS.forEach((col) => assert.ok(header.includes(col), col));
  const back = importTaskRows(rows);
  assert.equal(back[0].display, 'lower');
  assert.equal(back[0].warn, false);
  assert.equal(back[0].rotate, true);
  assert.equal(back[0].categoryLabel, 'Thủ thuật khoa');
  assert.deepEqual(back[0].locks, ['bp']);
});

test('TC-F218-03: Sheet cũ thiếu cột display/warn/rotate/categoryLabel', () => {
  const legacyHeader = TASK_HEADERS.filter((h) => !EDITOR_FIELDS.includes(h));
  const row = legacyHeader.map((h) => {
    if (h === 'id') return 'task_tt';
    if (h === 'code') return 'TT';
    if (h === 'name') return 'Thông tim';
    if (h === 'category') return 'THU_THUAT';
    if (h === 'blocker') return 'true';
    if (h === 'delta') return '0';
    if (h.endsWith('Json')) return '[]';
    return '';
  });
  const back = importTaskRows([legacyHeader, row]);
  assert.equal(back[0].display, 'both');
  assert.equal(back[0].warn, true);
  assert.equal(back[0].rotate, false);
  assert.equal(back[0].categoryLabel, '');
});

test('TC-F218-04: _meta customCategories JSON round-trip', () => {
  const json = exportCustomCategoriesJson([{ key: 'CUSTOM_1', label: 'Nhóm X' }]);
  const rows = metaObjectToRows({
    schemaVersion: 1,
    customCategories: json,
  });
  const meta = metaRowsToObject(rows);
  assert.ok(String(meta.customCategories).includes('CUSTOM_1'));
  const cats = importCustomCategories(meta.customCategories, [], []);
  assert.equal(cats.length, 1);
  assert.equal(cats[0].key, 'CUSTOM_1');
  assert.equal(cats[0].label, 'Nhóm X');
});

test('TC-F218-05: tái tạo customCategories từ categoryLabel khi _meta trống', () => {
  const tasks = [{
    id: 't1',
    code: 'X',
    name: 'X',
    category: 'CUSTOM_9',
    categoryLabel: 'Nhóm mới',
  }];
  const rows = exportTaskRows(tasks);
  const back = importTaskRows(rows);
  const cats = importCustomCategories('', back, []);
  assert.equal(cats.length, 1);
  assert.equal(cats[0].key, 'CUSTOM_9');
  assert.equal(cats[0].label, 'Nhóm mới');
  assert.equal(exportCustomCategoriesJson(cats).includes('CUSTOM_9'), true);
});

test('TC-F218-06: mergeTasksOnPull giữ customCategories local khi tasksAt fresh', async () => {
  const metaStore = new Map();
  globalThis.localStorage = {
    getItem: (k) => metaStore.get(k) ?? null,
    setItem: (k, v) => metaStore.set(k, String(v)),
    removeItem: (k) => metaStore.delete(k),
  };
  const { CLOUD_META_KEY } = await import('../src/logic/pendingSheetEdits.js');
  metaStore.set(CLOUD_META_KEY, JSON.stringify({ tasksAt: Date.now() }));
  const local = {
    departments: [{
      id: 'd1',
      tasks: [{ id: 't1', code: 'TT', display: 'lower' }],
      customCategories: [{ key: 'CUSTOM_1', label: 'Nhóm X' }],
    }],
  };
  const remote = {
    departments: [{
      id: 'd1',
      tasks: [{ id: 't1', code: 'TT', display: 'both' }],
      customCategories: [],
    }],
  };
  const next = mergeTasksOnPull(local, remote);
  assert.equal(next.departments[0].tasks[0].display, 'lower');
  assert.equal(next.departments[0].customCategories[0].key, 'CUSTOM_1');
});

test('TC-F218-07: assertCriticalSheetTabsWritten báo lỗi khi Task skipped', () => {
  const store = { departments: [{ id: 'd1', tasks: [{ id: 't1' }], staff: [] }] };
  assert.throws(
    () => assertCriticalSheetTabsWritten({ written: ['LichTuan'], skipped: ['Task'] }, store),
    (err) => err?.status === 403 && /tab Task/i.test(err.message),
  );
  assert.throws(
    () => assertCriticalSheetTabsWritten({ written: ['LichTuan'], skipped: [] }, store),
    (err) => err?.status === 403 && /không gồm tab Task/i.test(err.message),
  );
  assert.doesNotThrow(() => assertCriticalSheetTabsWritten(
    { written: ['Task', 'LichTuan'], skipped: [] },
    store,
  ));
});

test('TC-F218-08: header Task — locksJson rồi display/warn/rotate/categoryLabel', () => {
  const locksAt = TASK_HEADERS.indexOf('locksJson');
  assert.ok(locksAt >= 0);
  assert.deepEqual(TASK_HEADERS.slice(locksAt), [
    'locksJson', 'display', 'warn', 'rotate', 'categoryLabel',
  ]);
});

test('TC-F218-09: copy draft → export giữ session/blocker/triggerRT', () => {
  // Giả lập object sau handleSave (new + fromDraft + payload editor).
  const copied = {
    id: 'task_copy',
    code: 'TN2',
    name: 'Trực Ngày',
    category: 'THUONG_TRUC',
    session: 'SANG',
    blocker: true,
    triggerRT: false,
    delta: 0,
    scope: 'week',
    display: 'both',
    warn: true,
    rotate: false,
    owners: [],
    ownerOrder: [],
    fixedDays: [],
    fixedSlots: [],
    locks: [],
  };
  const back = importTaskRows(exportTaskRows([copied]));
  assert.equal(back[0].session, 'SANG');
  assert.equal(back[0].blocker, true);
  assert.equal(back[0].triggerRT, false);
});

test('TC-F201-CATH-20: hàng phân tách ghi «Lịch chuyên môn»', () => {
  const row = blankWeekSeparatorRow(5);
  assert.equal(row[0], WEEK_SPECIALTY_SECTION_LABEL);
  assert.equal(WEEK_SPECIALTY_SECTION_LABEL, 'Lịch chuyên môn');
  assert.equal(row.length, 5);
  assert.ok(row.slice(1).every((cell) => cell === ''));
});
