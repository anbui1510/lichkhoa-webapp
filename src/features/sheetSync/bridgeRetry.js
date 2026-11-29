/** F-304 — retry / abort helpers cho Sheet bridge (không phụ thuộc GIS token). */

export const BRIDGE_FETCH_MAX_ATTEMPTS = 4;
export const BRIDGE_FETCH_BASE_DELAY_MS = 450;

export function isBridgeAbortError(error) {
  return error?.name === 'AbortError' || error?.code === 'BRIDGE_ABORTED';
}

export function isRetryableBridgeNetworkError(error) {
  if (!error || isBridgeAbortError(error)) return false;
  if (error.name === 'TypeError' || error.name === 'NetworkError') return true;
  const msg = String(error.message || '');
  return /failed to fetch|networkerror|load failed|fetch.*aborted/i.test(msg);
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
