import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWeeklySchedule } from '../src/logic/schedulerEngine.js';
import { liveRoomShortageMessages } from '../src/logic/roomDuty.js';
import { buildSessionAlertRow, shortMissingLabel } from '../src/logic/warningResolve.js';
import { buildWeekDays } from '../src/logic/schedulerEngine.js';

const staffList = [
  { id: 'd1', shortName: 'TRANG' },
  { id: 'd2', shortName: 'THỊNH' },
];

const taskList = [
  {
    id: 'sapk',
    code: 'SAPK',
    name: 'SAPK',
    category: 'KHAC',
    locks: ['bp'],
    warn: true,
  },
  {
    id: 'tt_chinh',
    code: 'TT chính',
    name: 'TT chính',
    category: 'THU_THUAT',
    locks: ['bp'],
    warn: true,
  },
  {
    id: 'bp',
    code: 'BP',
    name: 'Bệnh phòng',
    category: 'KHAC',
    locks: [],
    fixedDays: [0, 1, 2, 3, 4],
    fixedSlots: [
      { day: 1, session: 'S' },
      { day: 1, session: 'C' },
    ],
    warn: true,
  },
];

const roomTable = {
  labels: ['BS', 'Chính', 'Hỗ trợ'],
  matrix: [
    ['THỊNH', 'TRANG'],
    ['b6', 'cc'],
    ['cc', ''],
  ],
};

test('TC-F211-14: auto — chính SAPK + hỗ trợ TT chính → roomWarnings Thiếu BP cc', () => {
  const { grid, roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList,
    taskList: [
      {
        ...taskList[0],
        fixedDays: [1],
        fixedSlots: [{ day: 1, session: 'S' }],
        owners: ['d1'],
      },
      {
        ...taskList[1],
        fixedDays: [1],
        fixedSlots: [
          { day: 1, session: 'S' },
          { day: 1, session: 'C' },
        ],
        owners: ['d2'],
        scope: 'month',
        display: 'both',
      },
      taskList[2],
    ],
    roomTable,
    monthRoles: [{ key: 'tt_chinh', label: 'TT chính', taskId: 'tt_chinh' }],
    monthGrid: {
      '2026-12-01|tt_chinh|S': 'THỊNH',
      '2026-12-01|tt_chinh|C': 'THỊNH',
    },
  });
  assert.match(String(grid.TRANG?.[1]?.S || ''), /SAPK/i);
  assert.match(String(grid.THỊNH?.[1]?.S || ''), /TT chính/i);
  assert.doesNotMatch(String(grid.TRANG?.[1]?.S || ''), /\bcc\b/i);
  assert.doesNotMatch(String(grid.THỊNH?.[1]?.S || ''), /\bcc\b/i);
  assert.ok(
    (roomWarnings || []).some((w) => /Bệnh phòng cc/i.test(w) && /không xếp/i.test(w)),
    `expected roomWarnings for cc, got ${JSON.stringify(roomWarnings)}`,
  );
});

test('TC-F211-15: shortMissingLabel — cảnh báo (Sáng, Chiều) → Thiếu BP cc', () => {
  const days = buildWeekDays('2026-11-30');
  const msg = 'Bệnh phòng cc: không xếp được T3 1/12 (Sáng, Chiều) — đã thử TRANG, THỊNH. Cần bổ sung.';
  const label = shortMissingLabel(msg, {
    days,
    grid: {
      TRANG: { 1: { S: 'SAPK', C: '' } },
      THỊNH: { 1: { S: 'TT chính', C: 'TT chính' } },
    },
    staffList,
    taskList,
  });
  assert.equal(label, 'Thiếu BP cc');
});

test('TC-F211-16: liveRoomShortageMessages khi grid tay (không cần auto)', () => {
  const days = buildWeekDays('2026-11-30');
  const messages = liveRoomShortageMessages({
    grid: {
      TRANG: {
        0: { S: '', C: '' },
        1: { S: 'SAPK', C: '' },
        2: { S: '', C: '' },
        3: { S: '', C: '' },
        4: { S: '', C: '' },
        5: { S: '', C: '' },
        6: { S: '', C: '' },
      },
      THỊNH: {
        0: { S: '', C: '' },
        1: { S: 'TT chính', C: 'TT chính' },
        2: { S: '', C: '' },
        3: { S: '', C: '' },
        4: { S: '', C: '' },
        5: { S: '', C: '' },
        6: { S: '', C: '' },
      },
    },
    staffList,
    days,
    sessions: ['S', 'C'],
    taskList,
    roomTable,
  });
  assert.ok(messages.some((w) => /Bệnh phòng cc/i.test(w) && /T3/i.test(w)));
  const row = buildSessionAlertRow(messages, {
    days,
    sessions: ['S', 'C'],
    weekWidth: 3 + 14 + 1,
    noteCol: 3 + 14,
    grid: {
      TRANG: { 1: { S: 'SAPK', C: '' } },
      THỊNH: { 1: { S: 'TT chính', C: 'TT chính' } },
    },
    staffList,
    taskList,
  });
  assert.ok(row.some((cell) => String(cell).includes('Thiếu BP cc')), `alert row=${JSON.stringify(row)}`);
});
