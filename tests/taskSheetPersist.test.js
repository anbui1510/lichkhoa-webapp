import test from 'node:test';
import assert from 'node:assert/strict';
import { TASK_HEADERS } from '../src/logic/sheetStore/constants.js';
import { exportTaskRows, importTaskRows } from '../src/logic/sheetStore/task.js';
import { blankWeekSeparatorRow, WEEK_SPECIALTY_SECTION_LABEL } from '../src/logic/cathSchedule.js';

test('TC-F304-40: Task headers gồm display, warn, rotate', () => {
  assert.ok(TASK_HEADERS.includes('display'));
  assert.ok(TASK_HEADERS.includes('warn'));
  assert.ok(TASK_HEADERS.includes('rotate'));
});

test('TC-F304-41: export/import giữ display=lower, warn=false, rotate', () => {
  const tasks = [{
    id: 'task_tt',
    code: 'TT chính',
    name: 'Thông tim Chính',
    category: 'THU_THUAT',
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
  assert.ok(header.includes('display'));
  assert.ok(header.includes('warn'));
  assert.ok(header.includes('rotate'));
  const back = importTaskRows(rows);
  assert.equal(back[0].display, 'lower');
  assert.equal(back[0].warn, false);
  assert.equal(back[0].rotate, true);
  assert.deepEqual(back[0].locks, ['bp']);
});

test('TC-F201-CATH-20: hàng phân tách ghi «Lịch chuyên môn»', () => {
  const row = blankWeekSeparatorRow(5);
  assert.equal(row[0], WEEK_SPECIALTY_SECTION_LABEL);
  assert.equal(WEEK_SPECIALTY_SECTION_LABEL, 'Lịch chuyên môn');
  assert.equal(row.length, 5);
  assert.ok(row.slice(1).every((cell) => cell === ''));
});
