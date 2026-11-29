import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWeeklySchedule, buildWeekDays } from '../src/logic/schedulerEngine.js';
import { liveRoomShortageMessages, DEFAULT_ROOM_LABELS } from '../src/logic/roomDuty.js';
import { isCoreWardDoctor, isPeriodLimitedStaff } from '../src/logic/traineePeriod.js';

test('TC-F217-07: isCoreWardDoctor theo title/position', () => {
  assert.equal(isPeriodLimitedStaff({ title: 'Hỗ trợ', position: 'Hỗ trợ' }), true);
  assert.equal(isCoreWardDoctor({ title: 'Hỗ trợ', position: 'Hỗ trợ' }), false);
  assert.equal(isCoreWardDoctor({ title: 'BS CK1', position: 'BS Cột 2' }), true);
  assert.equal(isCoreWardDoctor({ title: 'Giảng viên', position: 'BS Cột 1' }), true);
});

test('TC-F211-20: HV trên BP chính vẫn đổ BP — không cảnh báo thiếu', () => {
  const hv = { id: 'hv1', shortName: 'HV1', name: 'Hoc vien 1', title: 'Học viên', position: 'Hỗ trợ' };
  const staffList = [hv];
  const wardTask = {
    id: 'task_bp',
    code: 'Bệnh phòng',
    name: 'Bệnh phòng',
    category: 'PHONG_KHAM',
    warn: true,
    locks: [],
    fixedDays: [0, 1, 2, 3, 4],
    fixedSlots: [
      { day: 0, session: 'S' },
      { day: 0, session: 'C' },
    ],
  };
  const roomTable = {
    labels: [...DEFAULT_ROOM_LABELS],
    matrix: [
      ['HV1'],
      ['b2'],
      [''],
    ],
  };
  const { grid, roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList,
    taskList: [wardTask],
    monthRoles: [],
    monthGrid: {},
    sheets: [],
    leaveEntries: [],
    studyEntries: [],
    roomTable,
    sessions: ['S', 'C'],
  });
  assert.ok(String(grid.HV1[0].S || '').includes('b2'), 'vẫn đổ b2 cho HV');
  assert.equal(
    (roomWarnings || []).filter((line) => /bệnh phòng b2/i.test(line) && /không xếp được/i.test(line)).length,
    0,
    `HV-only must not warn, got ${JSON.stringify(roomWarnings)}`,
  );

  const days = buildWeekDays('2026-11-30');
  const live = liveRoomShortageMessages({
    grid: { HV1: [{ S: '', C: '' }] },
    staffList,
    days,
    sessions: ['S', 'C'],
    taskList: [wardTask],
    roomTable,
    monthGrid: {},
    monthRoles: [],
    cathGrid: {},
    cathRoles: [],
  });
  assert.equal(live.length, 0, `HV-only live must be empty, got ${JSON.stringify(live)}`);
});

test('TC-F211-20b: BS Cột free trên Chính — không cảnh báo thiếu', () => {
  const core = { id: 'c1', shortName: 'TRANG', name: 'Trang', title: 'BS CK1', position: 'BS Cột 2' };
  const wardTask = {
    id: 'task_bp',
    code: 'Bệnh phòng',
    name: 'Bệnh phòng',
    category: 'PHONG_KHAM',
    warn: true,
    locks: [],
    fixedDays: [0],
    fixedSlots: [
      { day: 0, session: 'S' },
      { day: 0, session: 'C' },
    ],
  };
  const roomTable = {
    labels: [...DEFAULT_ROOM_LABELS],
    matrix: [
      ['TRANG'],
      ['cc'],
      [''],
    ],
  };
  const { grid, roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList: [core],
    taskList: [wardTask],
    monthRoles: [],
    monthGrid: {},
    sheets: [],
    leaveEntries: [],
    studyEntries: [],
    roomTable,
    sessions: ['S', 'C'],
  });
  assert.ok(String(grid.TRANG[0].S || '').includes('cc'));
  assert.equal(
    (roomWarnings || []).filter((line) => /bệnh phòng cc/i.test(line)).length,
    0,
  );
});

test('TC-F211-20c: HV có cc không che cảnh báo khi BS khoa (Trang/Thịnh) bị khóa BP', () => {
  const trang = { id: 'trang', shortName: 'TRANG', title: 'BS CK1', position: 'BS Cột 2' };
  const thinh = { id: 'thinh', shortName: 'THỊNH', title: 'BS CK1', position: 'BS Cột 2' };
  const an = { id: 'an', shortName: 'AN', title: 'Học viên', position: 'Hỗ trợ' };
  const taskList = [
    {
      id: 'sapk',
      code: 'SAPK',
      locks: ['bp'],
      fixedDays: [1],
      fixedSlots: [{ day: 1, session: 'S' }],
      owners: ['trang'],
      warn: true,
    },
    {
      id: 'tt',
      code: 'TT chính',
      name: 'TT chính',
      category: 'THU_THUAT',
      scope: 'month',
      display: 'both',
      locks: ['bp'],
      warn: true,
    },
    {
      id: 'rt',
      code: 'RT',
      category: 'THUONG_TRUC',
      blocker: true,
      locks: [],
      dutyRole: 'ra_truc',
      fixedDays: [1],
      fixedSlots: [{ day: 1, session: 'S' }],
      owners: ['an'],
      warn: true,
    },
    {
      id: 'bp',
      code: 'Bệnh phòng',
      name: 'Bệnh phòng',
      category: 'PHONG_KHAM',
      locks: [],
      fixedDays: [1],
      fixedSlots: [
        { day: 1, session: 'S' },
        { day: 1, session: 'C' },
      ],
      warn: true,
    },
  ];
  const roomTable = {
    labels: [...DEFAULT_ROOM_LABELS],
    matrix: [
      ['TRANG', 'THỊNH', 'AN'],
      ['cc', '', 'cc'],
      ['', 'cc', ''],
    ],
  };
  const { grid, roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList: [trang, thinh, an],
    taskList,
    roomTable,
    monthRoles: [{ key: 'tt_chinh', label: 'TT chính', taskId: 'tt' }],
    monthGrid: { '2026-12-01|tt_chinh|S': 'THỊNH' },
    sessions: ['S', 'C'],
  });
  assert.match(String(grid.TRANG?.[1]?.S || ''), /SAPK/i);
  assert.match(String(grid.THỊNH?.[1]?.S || ''), /TT chính/i);
  assert.match(String(grid.AN?.[1]?.S || ''), /\bcc\b/i);
  assert.ok(
    (roomWarnings || []).some((w) => /\bcc\b/i.test(w) && /không xếp/i.test(w)),
    `HV có cc không được che Thiếu BP cc, got ${JSON.stringify(roomWarnings)} grid.AN=${JSON.stringify(grid.AN?.[1])}`,
  );

  const days = buildWeekDays('2026-11-30');
  const live = liveRoomShortageMessages({
    grid,
    staffList: [trang, thinh, an],
    days,
    sessions: ['S', 'C'],
    taskList,
    roomTable,
    monthGrid: { '2026-12-01|tt_chinh|S': 'THỊNH' },
    monthRoles: [{ key: 'tt_chinh', label: 'TT chính', taskId: 'tt' }],
  });
  assert.ok(
    live.some((w) => /\bcc\b/i.test(w) && /không xếp/i.test(w)),
    `live cũng phải Thiếu BP cc khi chỉ HV có phòng, got ${JSON.stringify(live)}`,
  );
});
