import { CLOUD_META_KEY, readCloudMetaLite } from './pendingSheetEdits.js';

export { CLOUD_META_KEY };

/** Giữ chỉnh sửa lưới tuần local đủ lâu để push Sheet kịp. */
export const WEEK_GRID_TTL_MS = 30 * 60_000;

export function isWeekGridFresh(now = Date.now()) {
  const at = Number(readCloudMetaLite().weekGridAt);
  return Number.isFinite(at) && at > 0 && now - at < WEEK_GRID_TTL_MS;
}
