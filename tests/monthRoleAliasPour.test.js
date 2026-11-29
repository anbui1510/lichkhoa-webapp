import test from 'node:test';
import assert from 'node:assert/strict';
import { readMonthCell } from '../src/logic/monthSchedule.js';
import { generateWeeklySchedule } from '../src/logic/schedulerEngine.js';
import { buildCathDisplayRows, resolveCathRoles } from '../src/logic/cathSchedule.js';

test('TC-F201-12: readMonthCell alias tc ↔ truc_chinh', () => {
  const grid = { '2026-11-24|truc_chinh|S': 'HIẾU' };
  assert.equal(readMonthCell(grid, '2026-11-24', 'tc', 'S'), 'HIẾU');
  assert.equal(readMonthCell(grid, '2026-11-24', 'truc_chinh', 'S'), 'HIẾU');
});

test('TC-F201-13: pour TC khi monthRoles=tc mà grid=truc_chinh', () => {
  const tasks = [
    { id: 'tc', code: 'TC', name: 'Trực chính', encodeDuty: true, category: 'THUONG_TRUC' },
    { id: 'tn', code: 'TN', dutyRole: 'truc_ngay', encodeDuty: false, category: 'THUONG_TRUC' },
    { id: 'vg', code: 'VG', dutyRole: 'vao_gac', encodeDuty: false, category: 'THUONG_TRUC' },
    { id: 'sn', code: 'SN', category: 'NGHI_VANG' },
  ];
  const staff = [
    { id: '1', shortName: 'HIẾU' },
    { id: '2', shortName: 'THỊNH' },
    { id: '3', shortName: 'PHỤNG' },
  ];
  const { grid } = generateWeeklySchedule({
    startDate: '2026-11-23',
    staffList: staff,
    taskList: tasks,
    monthRoles: [
      { key: 'tc', label: 'TC', taskId: 'tc' },
      { key: 'sn', label: 'SN', taskId: 'sn' },
    ],
    monthGrid: {
      '2026-11-24|truc_chinh|S': 'HIẾU',
      '2026-11-24|truc_chinh|C': 'THỊNH',
      '2026-11-24|sn|S': 'PHỤNG',
    },
  });
  assert.match(String(grid.HIẾU?.[1]?.S || ''), /TN|TC/i);
  assert.match(String(grid.THỊNH?.[1]?.C || ''), /VG/i);
  assert.match(String(grid.PHỤNG?.[1]?.S || ''), /SN/i);
});

test('TC-F201-CATH-14: TT hàng dưới đọc tháng qua alias / monthKey', () => {
  const roles = resolveCathRoles(
    [{ key: 'tt_chinh', label: 'TT chính', source: 'month', monthKey: 'tt_chinh', explicit: true }],
    [{ key: 'tt_chinh', label: 'TT chính' }],
  );
  const rows = buildCathDisplayRows({
    roles,
    days: [{ iso: '2026-11-24' }],
    sessions: ['S', 'C'],
    monthGrid: {
      '2026-11-24|tt_chinh|S': 'THỊNH',
      '2026-11-24|tt_chinh|C': 'ÂN',
    },
    cathGrid: {
      '2026-11-24|tt_chinh|S': '',
      '2026-11-24|tt_chinh|C': '',
    },
    monthRoles: [{ key: 'tt_chinh', label: 'TT chính' }],
  });
  assert.equal(rows[0][3], 'THỊNH');
  assert.equal(rows[0][4], 'ÂN');
});

test('TC-F201-CATH-15: cath role_task_tt + label TT vẫn đọc tt_chinh', () => {
  const roles = resolveCathRoles(
    [{ key: 'role_task_tt', label: 'TT', source: 'month', monthKey: 'role_task_tt', explicit: true }],
    [{ key: 'tt_chinh', label: 'TT chính' }],
  );
  assert.equal(roles[0].monthKey, 'tt_chinh');
  const rows = buildCathDisplayRows({
    roles,
    days: [{ iso: '2026-11-24' }],
    sessions: ['S'],
    monthGrid: { '2026-11-24|tt_chinh|S': 'THỊNH' },
    cathGrid: {},
    monthRoles: [{ key: 'tt_chinh', label: 'TT chính' }],
  });
  assert.equal(rows[0][3], 'THỊNH');
});

test('TC-F201-CATH-16: remap tt_chinh nhưng monthGrid còn role_* → vẫn hiện tên', () => {
  const monthRoles = [{ key: 'tt_chinh', label: 'TT chính' }];
  const roles = resolveCathRoles(
    [{ key: 'role_task_tt', label: 'TT chính', source: 'month', monthKey: 'role_task_tt', explicit: true }],
    monthRoles,
  );
  assert.equal(roles[0].monthKey, 'tt_chinh');
  const rows = buildCathDisplayRows({
    roles,
    days: [{ iso: '2026-11-23' }],
    sessions: ['S', 'C'],
    monthGrid: {
      '2026-11-23|role_task_tt|S': 'THỊNH',
      '2026-11-23|role_task_tt|C': 'ÂN',
    },
    cathGrid: {},
    monthRoles,
  });
  assert.equal(rows[0][3], 'THỊNH');
  assert.equal(rows[0][4], 'ÂN');
});

test('TC-F201-CATH-17: TTCC chính/phụ role_* không đè nhầm sang ttcc chung', () => {
  const monthRoles = [
    { key: 'role_ttcc_chinh', label: 'TTCC chính' },
    { key: 'role_ttcc_phu', label: 'TTCC phụ/' },
  ];
  const roles = resolveCathRoles(
    [
      { key: 'role_ttcc_chinh', label: 'TTCC chính', source: 'month', monthKey: 'role_ttcc_chinh', explicit: true },
      { key: 'role_ttcc_phu', label: 'TTCC phụ/', source: 'month', monthKey: 'role_ttcc_phu', explicit: true },
    ],
    monthRoles,
  );
  const rows = buildCathDisplayRows({
    roles,
    days: [{ iso: '2026-11-23' }],
    sessions: ['S'],
    monthGrid: {
      '2026-11-23|role_ttcc_chinh|S': 'A',
      '2026-11-23|role_ttcc_phu|S': 'B',
    },
    cathGrid: {},
    monthRoles,
  });
  assert.equal(rows[0][3], 'A');
  assert.equal(rows[1][3], 'B');
});

test('TC-F201-18: cath legacy truc_chinh + không khớp task TC → vẫn đổ TN/VG lên hàng BS', () => {
  const tasks = [
    { id: 'tn', code: 'TN', dutyRole: 'truc_ngay', category: 'THUONG_TRUC', blocker: true },
    { id: 'vg', code: 'VG', dutyRole: 'vao_gac', category: 'THUONG_TRUC', blocker: true },
    { id: 'c1', code: 'C1', name: 'Trực Cột 1 BV', encodeDuty: true, category: 'THUONG_TRUC', blocker: true },
    { id: 'rt', code: 'RT', dutyRole: 'ra_truc', category: 'THUONG_TRUC', blocker: true },
    { id: 'sapk', code: 'SAPK', category: 'PHONG_KHAM', scope: 'month' },
  ];
  const monthRoles = [
    { key: 'truc_chinh', label: 'Trực Chính' },
    { key: 'sapk', label: 'SAPK', taskId: 'sapk' },
  ];
  const cathRoles = [{
    key: 'truc_chinh',
    label: 'Trực Chính',
    source: 'month',
    monthKey: 'truc_chinh',
    explicit: true,
  }];
  const { grid } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList: [{ id: '1', shortName: 'TRANG' }],
    taskList: tasks,
    monthRoles,
    monthGrid: {
      '2026-11-30|truc_chinh|S': 'TRANG',
      '2026-11-30|truc_chinh|C': 'TRANG',
      '2026-11-30|sapk|S': 'TRANG',
    },
    cathRoles,
    sessions: ['S', 'C'],
  });
  assert.match(String(grid.TRANG?.[0]?.S || ''), /TN/i);
  assert.match(String(grid.TRANG?.[0]?.C || ''), /VG/i);
  assert.match(String(grid.TRANG?.[0]?.S || ''), /SAPK/i);
});

test('TC-F201-19: TT chính không taskId + display both → vẫn đổ mã TT lên hàng BS', () => {
  const tasks = [
    { id: 'tt', code: 'TT', name: 'Thông tim Can thiệp', category: 'THU_THUAT', scope: 'month', display: 'both' },
    { id: 'sapk', code: 'SAPK', category: 'PHONG_KHAM', scope: 'month' },
  ];
  const monthRoles = [
    { key: 'tt_chinh', label: 'TT chính' },
    { key: 'sapk', label: 'SAPK', taskId: 'sapk' },
  ];
  const { grid } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList: [{ id: '1', shortName: 'THỊNH' }],
    taskList: tasks,
    monthRoles,
    monthGrid: {
      '2026-11-30|tt_chinh|S': 'THỊNH',
      '2026-11-30|sapk|S': 'THỊNH',
    },
    cathRoles: [{
      key: 'tt_chinh',
      label: 'TT chính',
      source: 'month',
      monthKey: 'tt_chinh',
      explicit: true,
    }],
    sessions: ['S', 'C'],
  });
  assert.match(String(grid.THỊNH?.[0]?.S || ''), /\bTT\b/i);
  assert.match(String(grid.THỊNH?.[0]?.S || ''), /SAPK/i);
});
