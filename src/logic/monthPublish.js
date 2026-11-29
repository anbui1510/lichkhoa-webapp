/**
 * F-215 — tháng draft / published + cửa sổ User sửa (Epic 4.3).
 * Legacy sheets without status default to published (không ẩn lịch cũ với User).
 */

import { isMonthWindowOpen } from './editWindows.js';

export const MONTH_STATUS_DRAFT = 'draft';
export const MONTH_STATUS_PUBLISHED = 'published';

export function normalizeMonthPublishStatus(value) {
  return value === MONTH_STATUS_DRAFT ? MONTH_STATUS_DRAFT : MONTH_STATUS_PUBLISHED;
}

/** True nếu monthGrid có ô thuộc monthKey (ISO prefix YYYY-MM). */
export function monthGridHasDataForKey(monthGrid, monthKey) {
  const prefix = String(monthKey || '').trim();
  if (!prefix) return false;
  return Object.keys(monthGrid || {}).some((key) => {
    const k = String(key || '');
    return k.startsWith(`${prefix}-`) || k.startsWith(`${prefix}|`);
  });
}

/**
 * Status của monthKey đang xem.
 * - Có trong monthPublishByKey / khớp monthPublishStatus → dùng đó
 * - Legacy thiếu status → published
 */
export function monthPublishStatusOf(sheet, monthKey = sheet?.monthKey) {
  const key = String(monthKey || sheet?.monthKey || '').trim();
  if (!sheet) return MONTH_STATUS_PUBLISHED;
  const byKey = sheet.monthPublishByKey;
  if (key && byKey && typeof byKey === 'object' && byKey[key] != null && byKey[key] !== '') {
    return normalizeMonthPublishStatus(byKey[key]);
  }
  if (key && sheet.monthKey === key && sheet.monthPublishStatus) {
    return normalizeMonthPublishStatus(sheet.monthPublishStatus);
  }
  if (!key && sheet.monthPublishStatus) {
    return normalizeMonthPublishStatus(sheet.monthPublishStatus);
  }
  return MONTH_STATUS_PUBLISHED;
}

export function isMonthPublished(sheet, monthKey) {
  return monthPublishStatusOf(sheet, monthKey) === MONTH_STATUS_PUBLISHED;
}

export function canViewMonthDraft(user, actor) {
  const role = String(user?.role || '');
  if (role === 'Admin' || role === 'Mod') return true;
  if (actor?.kind === 'admin') return true;
  return false;
}

export function canManageMonthPublish(user, actor) {
  return canViewMonthDraft(user, actor);
}

export function shouldMaskMonthForViewer(sheet, user, actor, monthKey) {
  if (isMonthPublished(sheet, monthKey)) return false;
  return !canViewMonthDraft(user, actor);
}

/**
 * Mod/Admin luôn sửa. Member chỉ khi published + cửa sổ monthLockAt mở
 * và tab month không bị ẩn (`none`).
 */
export function canUserEditMonth(sheet, config, user, actor, now = new Date(), monthKey) {
  if (canViewMonthDraft(user, actor)) return true;
  if (actor?.kind !== 'member') return false;
  const level = actor?.access?.month;
  if (level === 'none') return false;
  if (!isMonthPublished(sheet, monthKey ?? sheet?.monthKey)) return false;
  if (!isMonthWindowOpen(config, now)) return false;
  // view hoặc edit: trong cửa sổ sau Public được sửa (effective edit).
  return level === 'view' || level === 'edit';
}

export function appendMonthAudit(sheet, entry) {
  const monthAuditLog = Array.isArray(sheet?.monthAuditLog) ? sheet.monthAuditLog.slice() : [];
  monthAuditLog.push({
    at: entry.at || new Date().toISOString(),
    by: entry.by || '',
    action: entry.action,
    monthKey: entry.monthKey || sheet?.monthKey || '',
    note: entry.note || '',
  });
  return monthAuditLog;
}

/**
 * Set publish status cho monthKey hiện tại (+ map theo key).
 */
export function withMonthPublishStatus(sheet, status, auditEntry, monthKey = sheet?.monthKey) {
  const key = String(monthKey || sheet?.monthKey || '').trim();
  const nextStatus = normalizeMonthPublishStatus(status);
  const monthPublishByKey = { ...(sheet?.monthPublishByKey || {}) };
  if (key) monthPublishByKey[key] = nextStatus;
  const next = {
    ...sheet,
    monthPublishStatus: nextStatus,
    monthPublishByKey,
  };
  if (auditEntry) {
    next.monthAuditLog = appendMonthAudit(sheet, {
      ...auditEntry,
      action: auditEntry.action || (nextStatus === MONTH_STATUS_PUBLISHED ? 'publish_month' : 'unpublish_month'),
      monthKey: key,
    });
  }
  return next;
}

/**
 * Đổi monthKey: nhớ status tháng cũ; tháng chưa từng có status
 * → draft nếu chưa có data, published nếu đã có data (legacy).
 */
export function openMonth(sheet, nextMonthKey) {
  const nextKey = String(nextMonthKey || '').trim();
  const prevKey = String(sheet?.monthKey || '').trim();
  const monthPublishByKey = { ...(sheet?.monthPublishByKey || {}) };

  if (prevKey) {
    const current = sheet?.monthPublishStatus
      ? normalizeMonthPublishStatus(sheet.monthPublishStatus)
      : (monthPublishByKey[prevKey] ? normalizeMonthPublishStatus(monthPublishByKey[prevKey]) : null);
    if (current) monthPublishByKey[prevKey] = current;
    else if (!Object.prototype.hasOwnProperty.call(monthPublishByKey, prevKey)) {
      monthPublishByKey[prevKey] = MONTH_STATUS_PUBLISHED;
    }
  }

  let nextStatus;
  if (nextKey && Object.prototype.hasOwnProperty.call(monthPublishByKey, nextKey)) {
    nextStatus = normalizeMonthPublishStatus(monthPublishByKey[nextKey]);
  } else if (monthGridHasDataForKey(sheet?.monthGrid, nextKey)) {
    nextStatus = MONTH_STATUS_PUBLISHED;
  } else {
    nextStatus = MONTH_STATUS_DRAFT;
  }
  if (nextKey) monthPublishByKey[nextKey] = nextStatus;

  return {
    ...sheet,
    monthKey: nextKey,
    monthPublishStatus: nextStatus,
    monthPublishByKey,
  };
}
