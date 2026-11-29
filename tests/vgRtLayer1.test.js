import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWeeklySchedule } from '../src/logic/schedulerEngine.js';

function dutyTasks() {
  return [
    { id: 'vg', code: 'VG', dutyRole: 'vao_gac', encodeDuty: false, category: 'THUONG_TRUC', blocker: true, display: 'week' },
    { id: 'rt', code: 'RT', dutyRole: 'ra_truc', encodeDuty: false, category: 'THUONG_TRUC', blocker: true, display: 'week' },
    { id: 'tn', code: 'TN', dutyRole: 'truc_ngay', encodeDuty: false, category: 'THUONG_TRUC', blocker: true, display: 'week' },
    { id: 'tk1', code: 'TK1', name: 'TK1', scope: 'month', encodeDuty: true, category: 'THUONG_TRUC', blocker: true, display: 'both' },
    { id: 'tc', code: 'TC', name: 'Trực chính', scope: 'month', encodeDuty: true, category: 'THUONG_TRUC', blocker: true, display: 'both' },
  ];
}

test('TC-F201-01b: TK1 Chiều CN → RT T2 đúng người; TK1 Sáng T2 không sinh RT; bỏ VG giả trên sheet tuần', () => {
  const staffList = [
    { id: '1', shortName: 'HƯNG', name: 'Hung', title: 'BS CK1', position: 'BS Cột 2' },
    { id: '2', shortName: 'AN', name: 'An', title: 'BS CK1', position: 'BS Cột 2' },
  ];
  const monthRoles = [
    { key: 'truc_chinh', label: 'TC' },
    { key: 'tk1', label: 'TK1' },
  ];
  const monthGrid = {
    '2026-11-29|tk1|C': 'HƯNG',
    '2026-11-30|tk1|S': 'AN',
  };
  // Sheet tuần trước còn VG oan cho AN ngày 29 — Layer 1 không được tin.
  const sheets = [{
    startDate: '2026-11-24',
    grid: {
      AN: [
        {}, {}, {}, {}, {},
        { S: 'VG', C: 'VG', isRT: false },
        {},
      ],
      HƯNG: [
        {}, {}, {}, {}, {},
        { S: '', C: 'VG', isRT: false },
        {},
      ],
    },
  }];
  const { grid } = generateWeeklySchedule({
    startDate: '2026-11-30',
    staffList,
    taskList: dutyTasks(),
    monthRoles,
    monthGrid,
    sheets,
    leaveEntries: [],
    studyEntries: [],
    roomTable: null,
    sessions: ['S', 'C'],
  });
  assert.equal(grid.HƯNG[0].S, 'RT');
  assert.equal(grid.HƯNG[0].C, 'RT');
  assert.equal(grid.AN[0].S, 'TN');
  assert.notEqual(grid.AN[0].S, 'RT');
  assert.ok(!String(grid.AN[0].C || '').includes('RT'));
  assert.ok(!String(grid.AN[0].C || '').includes('VG'));
});
