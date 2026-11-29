import test from 'node:test';
import assert from 'node:assert/strict';
import { roomDutiesOf } from '../src/logic/roomDuty.js';
import { monthRoleUsesCathRow } from '../src/logic/cathSchedule.js';
import { generateWeeklySchedule } from '../src/logic/schedulerEngine.js';

test('TC-F211-12: BP chính = primary, BP hỗ trợ = deputies theo từng phòng', () => {
  const table = {
    labels: ['BS', 'BP chính', 'BP hỗ trợ'],
    matrix: [
      ['THỊNH', 'TRANG'],
      ['b6', 'cc'],
      ['cc', ''],
    ],
  };
  const duties = roomDutiesOf(table);
  const b6 = duties.find((d) => d.room === 'b6');
  const cc = duties.find((d) => d.room === 'cc');
  assert.equal(b6.primary, 'THỊNH');
  assert.deepEqual(b6.deputies, []);
  assert.equal(cc.primary, 'TRANG');
  assert.deepEqual(cc.deputies, ['THỊNH']);
});

test('TC-F211-13: Trang bị khóa BP → Thịnh nhận cc (hỗ trợ)', () => {
  const staffList = [
    { id: 'd1', shortName: 'TRANG' },
    { id: 'd2', shortName: 'THỊNH' },
  ];
  const taskList = [
    {
      id: 'pktc',
      code: 'PKTC',
      name: 'Phòng khám',
      category: 'KHAC',
      blocker: true,
      locks: ['bp'],
      fixedDays: [0],
      fixedSlots: [{ day: 0, session: 'S' }],
      owners: ['d1'],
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
        { day: 0, session: 'S' },
        { day: 0, session: 'C' },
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
  const { grid, roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList,
    taskList,
    roomTable,
    monthRoles: [],
    monthGrid: {},
  });
  const trangS = String(grid.TRANG?.[0]?.S || '');
  const thinhS = String(grid.THỊNH?.[0]?.S || '');
  assert.match(trangS, /PKTC/i);
  assert.match(thinhS, /\bcc\b/i);
  assert.doesNotMatch(trangS, /\bcc\b/i);
  assert.ok(!(roomWarnings || []).some((w) => /\bcc\b/i.test(w) && /không xếp/i.test(w)));
});

test('TC-F211-13b: hai cột cùng ghi cc trên BP chính → cả hai nhận cc (đổ theo cột)', () => {
  const staffList = [
    { id: 'd1', shortName: 'TRANG', title: 'BS CK1', position: 'BS Cột 2' },
    { id: 'd2', shortName: 'AN', title: 'Học viên', position: 'Hỗ trợ' },
  ];
  const taskList = [
    {
      id: 'bp',
      code: 'BP',
      name: 'Bệnh phòng',
      category: 'KHAC',
      locks: [],
      fixedDays: [0],
      fixedSlots: [{ day: 0, session: 'S' }],
      warn: true,
    },
  ];
  const roomTable = {
    labels: ['BS', 'BP chính', 'BP hỗ trợ'],
    matrix: [
      ['TRANG', 'AN'],
      ['cc', 'cc'],
      ['', ''],
    ],
  };
  const { grid, roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList,
    taskList,
    roomTable,
    monthRoles: [],
    monthGrid: {},
  });
  assert.match(String(grid.TRANG?.[0]?.S || ''), /\bcc\b/i);
  assert.match(String(grid.AN?.[0]?.S || ''), /\bcc\b/i);
  assert.ok(!(roomWarnings || []).some((w) => /\bcc\b/i.test(w) && /không xếp/i.test(w)));
});

test('TC-F211-03b: RT không khóa BP → HV vẫn nhận phòng trên BP chính', () => {
  const hv = { id: 'h1', shortName: 'HƯNG', title: 'Học viên', position: 'Hỗ trợ' };
  const taskList = [
    {
      id: 'rt',
      code: 'RT',
      name: 'Ra Trực',
      category: 'THUONG_TRUC',
      blocker: true,
      locks: [],
      dutyRole: 'ra_truc',
      fixedDays: [0, 1],
      fixedSlots: [
        { day: 0, session: 'S' },
        { day: 0, session: 'C' },
        { day: 1, session: 'S' },
      ],
      owners: ['h1'],
      warn: true,
    },
    {
      id: 'bp',
      code: 'BP',
      name: 'Bệnh phòng',
      category: 'PHONG_KHAM',
      locks: [],
      fixedDays: [0, 1],
      fixedSlots: [
        { day: 0, session: 'S' },
        { day: 0, session: 'C' },
        { day: 1, session: 'S' },
      ],
      warn: true,
    },
  ];
  const roomTable = {
    labels: ['BS', 'BP chính', 'BP hỗ trợ'],
    matrix: [
      ['HƯNG'],
      ['b2, b5'],
      [''],
    ],
  };
  const { grid, roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList: [hv],
    taskList,
    roomTable,
    monthRoles: [],
    monthGrid: {},
  });
  assert.match(String(grid.HƯNG?.[0]?.S || ''), /\bb2\b/i);
  assert.match(String(grid.HƯNG?.[0]?.S || ''), /\bb5\b/i);
  assert.match(String(grid.HƯNG?.[0]?.S || ''), /\bRT\b/i);
  assert.match(String(grid.HƯNG?.[1]?.S || ''), /\bb2\b/i);
  assert.equal(
    (roomWarnings || []).filter((w) => /không xếp/i.test(w)).length,
    0,
  );
});

test('TC-F211-03c: chính free trên BP chính → hỗ trợ (hàng 3) không đổ khi phòng đã có', () => {
  const core = { id: 'c1', shortName: 'TRANG', title: 'BS CK1', position: 'BS Cột 2' };
  const support = { id: 's1', shortName: 'AN', title: 'Hỗ trợ', position: 'Hỗ trợ' };
  const taskList = [
    {
      id: 'bp',
      code: 'BP',
      name: 'Bệnh phòng',
      category: 'PHONG_KHAM',
      locks: [],
      fixedDays: [0],
      fixedSlots: [{ day: 0, session: 'S' }],
      warn: true,
    },
  ];
  const roomTable = {
    labels: ['BS', 'BP chính', 'BP hỗ trợ'],
    matrix: [
      ['TRANG', 'AN'],
      ['cc', ''],
      ['', 'cc'],
    ],
  };
  const { grid, roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList: [core, support],
    taskList,
    roomTable,
    monthRoles: [],
    monthGrid: {},
  });
  assert.match(String(grid.TRANG?.[0]?.S || ''), /\bcc\b/i);
  assert.doesNotMatch(String(grid.AN?.[0]?.S || ''), /\bcc\b/i);
  assert.ok(!(roomWarnings || []).some((w) => /\bcc\b/i.test(w) && /không xếp/i.test(w)));
});

test('TC-F211-21: nhiều phòng thiếu cùng buổi → một message gộp', () => {
  const a = { id: 'a', shortName: 'A', title: 'BS CK1', position: 'BS Cột 1' };
  const b = { id: 'b', shortName: 'B', title: 'BS CK1', position: 'BS Cột 2' };
  const lockA = {
    id: 'sn',
    code: 'SN',
    name: 'Sinh nhật',
    category: 'KHAC',
    blocker: true,
    locks: ['bp'],
    fixedDays: [0],
    fixedSlots: [{ day: 0, session: 'S' }],
    owners: ['a'],
    warn: true,
  };
  const lockB = {
    id: 'ro',
    code: 'RO',
    name: 'RO',
    category: 'KHAC',
    blocker: true,
    locks: ['bp'],
    fixedDays: [0],
    fixedSlots: [{ day: 0, session: 'S' }],
    owners: ['b'],
    warn: true,
  };
  const bp = {
    id: 'bp',
    code: 'BP',
    name: 'Bệnh phòng',
    category: 'PHONG_KHAM',
    locks: [],
    fixedDays: [0],
    fixedSlots: [{ day: 0, session: 'S' }],
    warn: true,
  };
  const roomTable = {
    labels: ['BS', 'BP chính', 'BP hỗ trợ'],
    matrix: [
      ['A', 'B'],
      ['b2', 'b3, b4'],
      ['', ''],
    ],
  };
  const { roomWarnings } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList: [a, b],
    taskList: [lockA, lockB, bp],
    roomTable,
    monthRoles: [],
    monthGrid: {},
  });
  const shortage = (roomWarnings || []).filter((w) => /không xếp/i.test(w));
  assert.equal(shortage.length, 1, `expected 1 consolidated warning, got ${JSON.stringify(shortage)}`);
  assert.match(shortage[0], /b2/i);
  assert.match(shortage[0], /b3/i);
  assert.match(shortage[0], /b4/i);
});

test('TC-F201-CATH-09: TT chính display both → đổ lên hàng BS', () => {
  const role = { key: 'tt_chinh', label: 'TT chính', taskId: 't_tt' };
  const tasks = [{ id: 't_tt', code: 'TT chính', category: 'THU_THUAT', scope: 'month', display: 'both' }];
  assert.equal(monthRoleUsesCathRow(role, [], [role], tasks), false);
});

test('TC-F201-CATH-10: TT chính display lower → không đổ hàng BS', () => {
  const role = { key: 'tt_chinh', label: 'TT chính', taskId: 't_tt' };
  const tasks = [{ id: 't_tt', code: 'TT chính', category: 'THU_THUAT', scope: 'month', display: 'lower' }];
  assert.equal(monthRoleUsesCathRow(role, [], [role], tasks), true);
});
