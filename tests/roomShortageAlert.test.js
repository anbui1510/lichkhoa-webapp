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
  labels: ['BS', 'BP chính', 'BP hỗ trợ'],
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
    (roomWarnings || []).some((w) => /\bcc\b/i.test(w) && /không xếp/i.test(w)),
    `expected roomWarnings for cc, got ${JSON.stringify(roomWarnings)}`,
  );
});

test('TC-F211-15: shortMissingLabel — cảnh báo gộp → Thiếu BP b2, b3', () => {
  const days = buildWeekDays('2026-11-30');
  const consolidated = 'Bệnh phòng b2, b3, b4: không xếp được T3 1/12 (Sáng) — đã thử A, B. Cần bổ sung.';
  assert.equal(shortMissingLabel(consolidated, { days }), 'Thiếu BP b2, b3, b4');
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

test('TC-F211-17: ô «TT chính» khớp task code TT — vẫn khóa BP', () => {
  const tasks = [
    { id: 'sapk', code: 'SAPK', name: 'SAPK', locks: ['task_benh_phong'], warn: true },
    {
      id: 'tt',
      code: 'TT',
      name: 'Thông tim Can thiệp',
      category: 'THU_THUAT',
      locks: ['task_benh_phong'],
      warn: true,
    },
    {
      id: 'task_benh_phong',
      code: 'Bệnh phòng',
      name: 'Bệnh phòng',
      locks: [],
      fixedDays: [1],
      fixedSlots: [
        { day: 1, session: 'S' },
        { day: 1, session: 'C' },
      ],
      warn: true,
    },
  ];
  const messages = liveRoomShortageMessages({
    grid: {
      TRANG: { 1: { S: 'SAPK', C: 'T1*' } },
      THỊNH: { 1: { S: 'TT chính', C: 'TT chính' } },
    },
    staffList,
    days: buildWeekDays('2026-11-30'),
    sessions: ['S', 'C'],
    taskList: tasks,
    roomTable,
  });
  assert.ok(
    messages.some((w) => /Bệnh phòng cc/i.test(w) && /T3/i.test(w)),
    `expected live Thiếu BP cc when cell is «TT chính» vs code TT, got ${JSON.stringify(messages)}`,
  );
});

test('TC-F211-18: Thiếu BP cc hiện Sáng+Chiều, không bị Thiếu T1 che', () => {
  const days = buildWeekDays('2026-11-30');
  const row = buildSessionAlertRow([
    'Không xếp được T1 T3 1/12 Sáng: người phụ trách đang bị khóa hoặc đang nghỉ.',
    'Bệnh phòng cc: không xếp được T3 1/12 (Sáng, Chiều) — đã thử TRANG, THỊNH. Cần bổ sung.',
    'RO khóa VG T3 1/12 Chiều',
  ], {
    days,
    sessions: ['S', 'C'],
    weekWidth: 3 + 14 + 1,
    noteCol: 3 + 14,
    grid: {
      TRANG: { 1: { S: 'SAPK', C: 'T1*' } },
      THỊNH: { 1: { S: 'TT chính', C: 'TT chính' } },
    },
    staffList,
    taskList,
  });
  const sang = String(row[5] || '');
  const chieu = String(row[6] || '');
  assert.match(sang, /Thiếu BP cc/, `T3 Sáng=${sang}`);
  assert.match(sang, /Thiếu T1/, `T3 Sáng should keep T1: ${sang}`);
  assert.match(chieu, /Thiếu BP cc/, `T3 Chiều must also show Thiếu BP cc, got ${chieu}`);
  assert.match(chieu, /RO khóa VG/, `T3 Chiều=${chieu}`);
});

test('TC-F211-19: TT chính display=lower trên lịch tháng vẫn khóa BP hỗ trợ', () => {
  const { grid, roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList,
    taskList: [
      {
        id: 'sapk',
        code: 'SAPK',
        locks: ['bp'],
        fixedDays: [1],
        fixedSlots: [
          { day: 1, session: 'S' },
          { day: 1, session: 'C' },
        ],
        owners: ['d1'],
        warn: true,
      },
      {
        id: 'tt_chinh',
        code: 'TT',
        name: 'TT chính',
        category: 'THU_THUAT',
        scope: 'month',
        display: 'lower',
        locks: ['bp'],
        warn: true,
      },
      {
        id: 'bp',
        code: 'BP',
        name: 'Bệnh phòng',
        locks: [],
        fixedDays: [1],
        fixedSlots: [
          { day: 1, session: 'S' },
          { day: 1, session: 'C' },
        ],
        warn: true,
      },
    ],
    roomTable,
    monthRoles: [{ key: 'tt_chinh', label: 'TT chính', taskId: 'tt_chinh' }],
    monthGrid: {
      '2026-12-01|tt_chinh|S': 'THỊNH',
      '2026-12-01|tt_chinh|C': 'THỊNH',
    },
    cathRoles: [{
      key: 'tt_chinh',
      label: 'TT chính',
      source: 'month',
      monthKey: 'tt_chinh',
      explicit: true,
    }],
  });
  assert.doesNotMatch(String(grid.THỊNH?.[1]?.S || ''), /\bcc\b/i);
  assert.doesNotMatch(String(grid.TRANG?.[1]?.S || ''), /\bcc\b/i);
  assert.ok(
    (roomWarnings || []).some((w) => /\bcc\b/i.test(w) && /không xếp/i.test(w)),
    `expected roomWarnings including cc when TT is lower-row only, got ${JSON.stringify(roomWarnings)} grid.THINH=${JSON.stringify(grid.THỊNH?.[1])}`,
  );
});
