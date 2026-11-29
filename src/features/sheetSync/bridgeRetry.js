/** F-304 — retry / abort helpers cho Sheet bridge (không phụ thuộc GIS token). */

/** Apps Script cold start hay chậm/CORS tạm — cần backoff dài hơn vài trăm ms. */
export const BRIDGE_FETCH_MAX_ATTEMPTS = 5;
export const BRIDGE_FETCH_BASE_DELAY_MS = 1200;

export function isBridgeAbortError(error) {
  return error?.name === 'AbortError' || error?.code === 'BRIDGE_ABORTED';
}

/** Proxy chưa có route (SPA / Express 405) → fallback URL Apps Script. */
export function shouldFallbackToDirectBridge(status) {
  return status === 404 || status === 405;
}

export function isRetryableBridgeNetworkError(error) {
  if (!error || isBridgeAbortError(error)) return false;
  if (error?.code === 'BRIDGE_NETWORK') return true;
  if (error.name === 'TypeError' || error.name === 'NetworkError') return true;
  const msg = String(error.message || '');
  return /failed to fetch|networkerror|load failed|fetch.*aborted|tạm không kết nối được sheet bridge/i.test(msg);
}

export function bridgeRetryDelayMs(attemptIndex, baseMs = BRIDGE_FETCH_BASE_DELAY_MS) {
  const n = Math.max(0, Number(attemptIndex) || 0);
  return baseMs * (2 ** n);
}

export function sleepMs(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const err = new Error('Đã hủy kết nối Sheet bridge.');
      err.name = 'AbortError';
      err.code = 'BRIDGE_ABORTED';
      reject(err);
      return;
    }
    const timer = setTimeout(resolve, ms);
    const onAbort = () => {
      clearTimeout(timer);
      const err = new Error('Đã hủy kết nối Sheet bridge.');
      err.name = 'AbortError';
      err.code = 'BRIDGE_ABORTED';
      reject(err);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Có cache local đủ dùng khi bridge tạm chết (F5 vẫn vào được app). */
export function localStoreHasUsableSheetCache(store) {
  const dept = store?.departments?.[0] || store?.departments?.find?.(Boolean);
  if (!dept) return false;
  if ((dept.staff?.length || 0) > 0) return true;
  if ((dept.tasks?.length || 0) > 0) return true;
  return false;
}

/** `_meta.updatedAt` local còn mới → F5 không cần gọi bridge ngay. */
export const SHEET_CACHE_FRESH_MS = 15 * 60 * 1000;

export function isCloudMetaFresh(updatedAt, maxAgeMs = SHEET_CACHE_FRESH_MS, nowMs = Date.now()) {
  if (!updatedAt) return false;
  const ts = new Date(updatedAt).getTime();
  if (!Number.isFinite(ts)) return false;
  return nowMs - ts < maxAgeMs;
}
