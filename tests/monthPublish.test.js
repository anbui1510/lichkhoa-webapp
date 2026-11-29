import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MONTH_STATUS_DRAFT,
  MONTH_STATUS_PUBLISHED,
  canUserEditMonth,
  monthGridHasDataForKey,
  monthPublishStatusOf,
  openMonth,
  shouldMaskMonthForViewer,
  withMonthPublishStatus,
} from '../src/logic/monthPublish.js';

const memberActor = { kind: 'member', access: { month: 'edit' } };
const adminActor = { kind: 'admin', access: {} };
const user = { role: 'User' };
const mod = { role: 'Mod' };

test('TC-F215-01: legacy không status → published', () => {
  assert.equal(monthPublishStatusOf({ monthKey: '2026-04' }), MONTH_STATUS_PUBLISHED);
  assert.equal(monthPublishStatusOf(null), MONTH_STATUS_PUBLISHED);
});

test('TC-F215-02: mask User draft', () => {
  const sheet = { monthKey: '2026-04', monthPublishStatus: MONTH_STATUS_DRAFT };
  assert.equal(shouldMaskMonthForViewer(sheet, user, memberActor), true);
});

test('TC-F215-03: Mod thấy draft', () => {
  const sheet = { monthKey: '2026-04', monthPublishStatus: MONTH_STATUS_DRAFT };
  assert.equal(shouldMaskMonthForViewer(sheet, mod, adminActor), false);
});

test('TC-F215-04/05: Public / Unpublish + audit', () => {
  const base = { monthKey: '2026-04', monthPublishStatus: MONTH_STATUS_DRAFT };
  const published = withMonthPublishStatus(base, MONTH_STATUS_PUBLISHED, { by: 'a@x.com' });
  assert.equal(published.monthPublishStatus, MONTH_STATUS_PUBLISHED);
  assert.equal(published.monthPublishByKey['2026-04'], MONTH_STATUS_PUBLISHED);
  assert.equal(published.monthAuditLog.at(-1).action, 'publish_month');

  const draft = withMonthPublishStatus(published, MONTH_STATUS_DRAFT, { by: 'a@x.com' });
  assert.equal(draft.monthPublishStatus, MONTH_STATUS_DRAFT);
  assert.equal(draft.monthAuditLog.at(-1).action, 'unpublish_month');
});

test('TC-F215-06: User edit published + open', () => {
  const sheet = { monthKey: '2026-04', monthPublishStatus: MONTH_STATUS_PUBLISHED };
  const config = { monthLockAt: '2099-01-01T00:00:00.000Z' };
  assert.equal(canUserEditMonth(sheet, config, user, memberActor), true);
});

test('TC-F215-07: User edit locked', () => {
  const sheet = { monthKey: '2026-04', monthPublishStatus: MONTH_STATUS_PUBLISHED };
  const config = { monthLockAt: '2000-01-01T00:00:00.000Z' };
  assert.equal(canUserEditMonth(sheet, config, user, memberActor), false);
  assert.equal(canUserEditMonth(sheet, config, mod, adminActor), true);
});

test('TC-F215-08: User edit draft', () => {
  const sheet = { monthKey: '2026-04', monthPublishStatus: MONTH_STATUS_DRAFT };
  const config = { monthLockAt: null };
  assert.equal(canUserEditMonth(sheet, config, user, memberActor), false);
});

test('openMonth: tháng trống → draft; có data → published', () => {
  const empty = openMonth({ monthKey: '2026-03', monthGrid: {} }, '2026-05');
  assert.equal(empty.monthKey, '2026-05');
  assert.equal(empty.monthPublishStatus, MONTH_STATUS_DRAFT);

  const withData = openMonth(
    { monthKey: '2026-03', monthGrid: { '2026-06-01|r|S': 'A' } },
    '2026-06'
  );
  assert.equal(withData.monthPublishStatus, MONTH_STATUS_PUBLISHED);
  assert.equal(monthGridHasDataForKey({ '2026-06-01|r|S': 'A' }, '2026-06'), true);
});

test('member month:view vẫn sửa trong cửa sổ sau Public', () => {
  const sheet = { monthKey: '2026-04', monthPublishStatus: MONTH_STATUS_PUBLISHED };
  const viewActor = { kind: 'member', access: { month: 'view' } };
  assert.equal(
    canUserEditMonth(sheet, { monthLockAt: null }, user, viewActor),
    true
  );
});
