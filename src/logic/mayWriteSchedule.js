/**
 * F-210 / F-214 / F-215 — ai được PUT SoT lịch.
 * Pure (không Prisma) để unit test / middleware dùng chung.
 */

import { isLeaveWindowOpen, isMonthWindowOpen } from './editWindows.js';

const FULL = new Set(['Admin', 'Mod']);

/**
 * @param {string} role
 * @param {{ leaveLockAt?: unknown, monthLockAt?: unknown } | null | undefined} config
 * @param {Date} [now]
 */
export function mayWriteSchedule(role, config, now = new Date()) {
  if (FULL.has(String(role || ''))) return true;
  if (String(role || '') === 'User') {
    return isLeaveWindowOpen(config, now) || isMonthWindowOpen(config, now);
  }
  return false;
}
