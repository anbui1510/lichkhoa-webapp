import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpreadsheetId } from '../src/logic/sheetStore/parseSpreadsheetId.js';
import { exportNhanSuRows, importNhanSuRows } from '../src/logic/sheetStore/nhanSu.js';
import { exportTaskRows, importTaskRows } from '../src/logic/sheetStore/task.js';
import { exportWeekRows, importWeekRows } from '../src/logic/sheetStore/week.js';
import { exportStoreToTabs, importTabsToStore } from '../src/logic/sheetStore/bundle.js';

// docs/specs/features/F-304-google-sheets-backend/spec.md

test('TC-F304-01: parseSpreadsheetId from URL', () => {
  const id = parseSpreadsheetId('https://docs.google.com/spreadsheets/d/abc123XYZ/edit');
  assert.equal(id, 'abc123XYZ');
});

test('TC-F304-02: NhanSu round-trip', () => {
  const staff = [{
    id: 'doc_1',
    name: 'Test',
    shortName: 'T',
    title: 'BS',
    dutyQuota: 6,
    buBalance: 1,
    phepBalance: 2,
    email: 'a@b.co',
    loginEmail: 'a@b.co',
    position: 'BS',
    accessRole: 'member',
    access: { week: 'edit', month: 'view', leave: 'edit', study: 'view', calendar: 'view', dashboard: 'none', staff: 'none', tasks: 'none' },
    taskDuties: [{
      id: 'duty_1',
      taskId: 'task_tn',
      days: [0, 2],
      slots: [{ day: 0, session: 'S' }, { day: 2, session: 'C' }],
      substituteId: 'doc_2',
      enabled: true,
    }],
  }];
  const rows = exportNhanSuRows(staff);
  assert.ok(rows[0].includes('taskDutiesJson'));
  const back = importNhanSuRows(rows);
  assert.equal(back.length, 1);
  assert.equal(back[0].id, 'doc_1');
  assert.equal(back[0].access.week, 'edit');
  assert.equal(back[0].loginEmail, 'a@b.co');
  assert.equal(back[0].taskDuties.length, 1);
  assert.equal(back[0].taskDuties[0].taskId, 'task_tn');
  assert.equal(back[0].taskDuties[0].substituteId, 'doc_2');
  assert.deepEqual(back[0].taskDuties[0].slots, [
    { day: 0, session: 'S' },
    { day: 2, session: 'C' },
  ]);
});

test('TC-F304-44: NhanSu thiếu taskDutiesJson → []', () => {
  const header = [
    'id', 'name', 'shortName', 'title', 'dutyQuota', 'buBalance', 'phepBalance',
    'email', 'loginEmail', 'position', 'deptId', 'deptLabel', 'accessRole',
    'studyFrom', 'studyTo', 'showInWeek',
    'access_week', 'access_month', 'access_leave', 'access_study',
    'access_calendar', 'access_dashboard', 'access_staff', 'access_tasks',
  ];
  const back = importNhanSuRows([
    header,
    ['doc_x', 'X', 'X', 'BS', 0, 0, 0, 'x@y.z', '', 'BS', '', '', 'member', '', '', 'on', 'edit', 'view', 'edit', 'view', 'view', 'none', 'none', 'none'],
  ]);
  assert.equal(back[0].id, 'doc_x');
  assert.deepEqual(back[0].taskDuties, []);
});

test('TC-F304-03: Task round-trip', () => {
  const tasks = [{
    id: 'task_1',
    code: 'TN',
    name: 'Trực ngày',
    category: 'THUONG_TRUC',
    session: 'SANG',
    scope: 'week',
    description: '',
    blocker: true,
    delta: 0,
    owners: [],
    ownerOrder: ['doc_1'],
    fixedDays: [],
    fixedSlots: [],
    locks: [],
    display: 'lower',
    warn: false,
    rotate: true,
    categoryLabel: 'Thường Trực',
  }];
  const rows = exportTaskRows(tasks);
  const back = importTaskRows(rows);
  assert.equal(back[0].code, 'TN');
  assert.equal(back[0].blocker, true);
  assert.equal(back[0].display, 'lower');
  assert.equal(back[0].warn, false);
  assert.equal(back[0].rotate, true);
  assert.equal(back[0].categoryLabel, 'Thường Trực');
});

test('TC-F304-04: week_cell round-trip', () => {
  const deptSheets = {
    activeSheetId: 'sh1',
    sheets: [{
      id: 'sh1',
      name: 'Sheet 1',
      startDate: '2026-09-14',
      grid: {
        doc_1: [
          { S: 'TN', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
        ],
      },
      weeks: {},
    }],
  };
  const rows = exportWeekRows(deptSheets);
  const imported = importWeekRows(rows);
  assert.equal(imported.sheets[0].grid.doc_1[0].S, 'TN');
});

test('TC-F304-18: room_meta round-trip (F-211 roomTable on LichTuan)', () => {
  const deptSheets = {
    activeSheetId: 'sh1',
    sheets: [{
      id: 'sh1',
      name: 'Sheet 1',
      startDate: '2026-09-14',
      grid: {},
      weeks: {},
      roomTable: {
        labels: ['Tên bệnh phòng', 'BS chính', 'BS phụ 1'],
        matrix: [['LOI', 'PHUNG'], ['An', 'Binh'], ['', 'Cuong']],
        colWidths: [120, 120],
        rowHeights: [32, 32, 32],
      },
    }],
  };
  const rows = exportWeekRows(deptSheets);
  assert.ok(rows.some((row) => row[0] === 'room_meta'));
  const imported = importWeekRows(rows);
  assert.equal(imported.sheets[0].roomTable.matrix[0][0], 'LOI');
  assert.equal(imported.sheets[0].roomTable.matrix[1][1], 'Binh');
});

test('TC-F219-01: layout_meta round-trip (weekColWidths + cellStyles + weekMerges)', () => {
  const deptSheets = {
    activeSheetId: 'sh1',
    sheets: [{
      id: 'sh1',
      name: 'Sheet 1',
      startDate: '2026-11-30',
      grid: {},
      weeks: {},
      weekColWidths: [78, 48, 48, 120, 120],
      weekRowHeights: [30, 16, 34],
      weekMerges: [{ row: 0, col: 3, rowspan: 1, colspan: 2 }],
      cellStyles: { 'w|AN|2026-12-01|S': { bold: true, bg: '#fff59d' } },
    }],
  };
  const rows = exportWeekRows(deptSheets);
  assert.ok(rows.some((row) => row[0] === 'layout_meta'));
  const imported = importWeekRows(rows);
  assert.deepEqual(imported.sheets[0].weekColWidths, [78, 48, 48, 120, 120]);
  assert.deepEqual(imported.sheets[0].weekRowHeights, [30, 16, 34]);
  assert.deepEqual(imported.sheets[0].weekMerges, [{ row: 0, col: 3, rowspan: 1, colspan: 2 }]);
  assert.equal(imported.sheets[0].cellStyles['w|AN|2026-12-01|S'].bold, true);
});

test('TC-F219-02: layout_meta monthColWidths round-trip', () => {
  const deptSheets = {
    activeSheetId: 'sh1',
    sheets: [{
      id: 'sh1',
      name: 'Sheet 1',
      startDate: '2026-11-30',
      grid: {},
      weeks: {},
      monthColWidths: { task: 180, d0: 96, d1: 72 },
    }],
  };
  const rows = exportWeekRows(deptSheets);
  assert.ok(rows.some((row) => row[0] === 'layout_meta'));
  const imported = importWeekRows(rows);
  assert.deepEqual(imported.sheets[0].monthColWidths, { task: 180, d0: 96, d1: 72 });
});

test('TC-F304-05: bundle export/import meta + staff', () => {
  const store = {
    activeDeptId: 'dept_a',
    departments: [{
      id: 'dept_a',
      name: 'Tim',
      code: 'TIM',
      staff: [{ id: 's1', name: 'A', shortName: 'A', title: 'BS', dutyQuota: 1, buBalance: 0, phepBalance: 0, email: 'x@y.z' }],
      tasks: [],
      leaveEntries: [],
      studyEntries: [],
    }],
    sheetsByDept: {
      dept_a: { activeSheetId: 'sh1', sheets: [{ id: 'sh1', name: 'S1', startDate: '2026-09-14', grid: {}, weeks: {} }] },
    },
  };
  const tabs = exportStoreToTabs(store);
  assert.ok(tabs.NhanSu?.length > 1);
  const next = importTabsToStore(tabs, store);
  assert.equal(next.departments[0].name, 'Tim');
  assert.equal(next.departments[0].staff[0].id, 's1');
});
