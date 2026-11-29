import test from 'node:test';
import assert from 'node:assert/strict';
import { exportWeekRows, importWeekRows } from '../src/logic/sheetStore/week.js';

/** TC-F304-04b — không mash tuần khác / snapshot stale vào grid đang mở. */
test('TC-F304-04b: multi-week import keeps active grid; other weeks → weeks[]', () => {
  const active = '2026-11-23';
  const prev = '2026-11-16';
  const deptSheets = {
    activeSheetId: 'sh1',
    sheets: [{
      id: 'sh1',
      name: 'Sheet 1',
      startDate: active,
      grid: {
        doc_1: [
          { S: 'PK-MOI', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
          { S: '', R: '', C: '', T: '' },
        ],
      },
      weeks: {
        [prev]: {
          grid: {
            doc_1: [
              { S: 'TN-CU', R: '', C: 'VG-CU', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
            ],
          },
        },
        [active]: {
          grid: {
            doc_1: [
              { S: 'PK-SNAPSHOT-CU', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
              { S: '', R: '', C: '', T: '' },
            ],
          },
        },
      },
    }],
  };
  const rows = exportWeekRows(deptSheets);
  const imported = importWeekRows(rows);
  const sh = imported.sheets[0];
  assert.equal(sh.grid.doc_1[0].S, 'PK-MOI');
  assert.equal(sh.grid.doc_1[0].C || '', '');
  assert.equal(sh.weeks[prev].grid.doc_1[0].S, 'TN-CU');
  assert.equal(sh.weeks[prev].grid.doc_1[0].C, 'VG-CU');
  assert.equal(sh.weeks[active], undefined);
});
