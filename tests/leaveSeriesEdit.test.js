import test from 'node:test';
import assert from 'node:assert/strict';
import { leaveSeriesEdit, leaveCovers, seriesLeave } from '../src/logic/leaveRepeat.js';

test('TC-F218-01: seriesLeave nhận khoảng nhiều ngày', () => {
  assert.equal(seriesLeave({ from: '2026-12-01', to: '2026-12-05' }), true);
  assert.equal(seriesLeave({ from: '2026-12-01', to: '2026-12-01' }), false);
});

test('TC-F218-02: sửa một ngày trong khoảng — tách entry mới, gốc loại ngày đó', () => {
  const entry = {
    id: 'leave_1',
    shortName: 'THẢO',
    from: '2026-12-01',
    to: '2026-12-05',
    type: 'P',
    sessions: ['S', 'C'],
  };
  const patch = {
    shortName: 'THẢO',
    from: '2026-12-01',
    to: '2026-12-05',
    type: 'CT',
    sessions: ['S'],
    note: 'Hội nghị',
  };
  const { keep, created } = leaveSeriesEdit(entry, '2026-12-03', 'one', patch);
  assert.ok(keep);
  assert.equal(keep.id, 'leave_1');
  assert.ok(keep.exdates.includes('2026-12-03'));
  assert.equal(leaveCovers(keep, '2026-12-03'), false);
  assert.equal(leaveCovers(keep, '2026-12-02'), true);
  assert.ok(created);
  assert.notEqual(created.id, 'leave_1');
  assert.equal(created.from, '2026-12-03');
  assert.equal(created.to, '2026-12-03');
  assert.equal(created.type, 'CT');
  assert.deepEqual(created.sessions, ['S']);
});

test('TC-F218-03: sửa ngày này và tiếp theo — cắt gốc, tạo series mới từ ngày đó', () => {
  const entry = {
    id: 'leave_1',
    shortName: 'THẢO',
    from: '2026-12-01',
    to: '2026-12-10',
    type: 'P',
    sessions: ['S', 'C'],
  };
  const patch = {
    shortName: 'THẢO',
    from: '2026-12-01',
    to: '2026-12-10',
    type: 'CT',
    sessions: ['C'],
  };
  const { keep, created } = leaveSeriesEdit(entry, '2026-12-05', 'following', patch);
  assert.equal(keep.to, '2026-12-04');
  assert.equal(keep.type, 'P');
  assert.equal(created.from, '2026-12-05');
  assert.equal(created.to, '2026-12-10');
  assert.equal(created.type, 'CT');
  assert.notEqual(created.id, 'leave_1');
});

test('TC-F218-04: sửa tất cả — giữ id, áp patch', () => {
  const entry = {
    id: 'leave_1',
    shortName: 'THẢO',
    from: '2026-12-01',
    to: '2026-12-05',
    type: 'P',
  };
  const { keep, created } = leaveSeriesEdit(entry, '2026-12-03', 'all', {
    ...entry,
    type: 'CT',
    note: 'x',
  });
  assert.equal(keep.id, 'leave_1');
  assert.equal(keep.type, 'CT');
  assert.equal(created, null);
});
