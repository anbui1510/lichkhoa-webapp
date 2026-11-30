import { getGoogleIdToken } from './googleIdToken.js';
import {
  BRIDGE_FETCH_MAX_ATTEMPTS,
  bridgeRetryDelayMs,
  isBridgeAbortError,
  isRetryableBridgeNetworkError,
  shouldFallbackToDirectBridge,
  sleepMs,
} from './bridgeRetry.js';
import { enqueueBridgeJob } from './bridgeQueue.js';

export {
  BRIDGE_FETCH_MAX_ATTEMPTS,
  BRIDGE_FETCH_BASE_DELAY_MS,
  bridgeRetryDelayMs,
  isBridgeAbortError,
  isRetryableBridgeNetworkError,
  shouldFallbackToDirectBridge,
  sleepMs,
  localStoreHasUsableSheetCache,
} from './bridgeRetry.js';

/** Same-origin Pages Function — hết CORS browser→Apps Script. */
export const BRIDGE_PROXY_PATH = '/api/sheet-bridge';
const DIRECT_URL = import.meta.env.VITE_SHEET_BRIDGE_URL || '';

function normalizeBridgeError(message) {
  const msg = String(message || '').trim();
  if (/api key/i.test(msg)) {
    return (
      'Bridge Sheet: Apps Script cần liên kết đúng Google Cloud project (cùng OAuth client) ' +
      'và deploy lại Web App từ google-apps-script/Code.gs. Chi tiết: docs/DEPLOY-GOOGLE-SHEETS.md.'
    );
  }
  if (/^invalid value$/i.test(msg)) {
    return (
      'Token Google hết hạn hoặc ID Sheet sai. Thử: (1) Đăng xuất → đăng nhập lại Google; ' +
      '(2) Tài khoản → kiểm tra link Sheet; ' +
      '(3) Cloudflare VITE_GOOGLE_CLIENT_ID khớp OAuth Web trên Google Cloud.'
    );
  }
  if (/spreadsheetId không hợp lệ/i.test(msg)) return msg;
  if (/SpreadsheetApp\.openById|auth\/spreadsheets|permission to call SpreadsheetApp/i.test(msg)) {
    return (
      'Bridge (Gmail IT deploy) chưa được cấp quyền Google Sheets. ' +
      'Apps Script editor → chọn hàm authorizeSpreadsheetOnce → Chạy → Cho phép (quyền Sheets) → ' +
      'Deploy → Manage → Edit → New version. Sheet phải Share Editor cho đúng Gmail deploy. ' +
      'Không liên quan UrlFetchApp / proxy secret.'
    );
  }
  if (/UrlFetchApp|external_request|BRIDGE_PROXY_SECRET|authorizeBridge/i.test(msg)) {
    // Giữ nguyên message từ bridge/proxy nếu đã hướng dẫn 5c; không đè bản cũ 5b.
    if (/SHEET_BRIDGE_PROXY_SECRET|mục 5c|proxy/i.test(msg)) return msg;
    return (
      'Bridge chưa UrlFetchApp. Cách mới (khuyến nghị, không cần Chạy authorize): ' +
      'Cloudflare → SHEET_BRIDGE_PROXY_SECRET + Apps Script Script properties → BRIDGE_PROXY_SECRET ' +
      '(cùng chuỗi) + Deploy New version Code.gs. Chi tiết: docs/SETUP-BRIDGE-IT-ONCE.md mục 5c.'
    );
  }
  return msg || 'Lỗi đồng bộ Sheet.';
}

function networkBridgeError(cause) {
  const err = new Error(
    'Tạm không kết nối được Sheet bridge (Apps Script bận hoặc mạng chập chờn). ' +
      'Đợi vài giây rồi bấm «Đồng bộ từ Sheet» — không cần đổi VITE_SHEET_BRIDGE_URL nếu trước đó vẫn dùng được.'
  );
  err.status = 0;
  err.code = 'BRIDGE_NETWORK';
  err.cause = cause;
  return err;
}

function abortBridgeError() {
  const err = new Error('Đã hủy kết nối Sheet bridge.');
  err.name = 'AbortError';
  err.code = 'BRIDGE_ABORTED';
  return err;
}

/**
 * Ưu tiên POST same-origin `/api/sheet-bridge` (Pages Function).
 * Dev / thiếu Function → gọi thẳng `VITE_SHEET_BRIDGE_URL`.
 */
export async function fetchBridgeResponse(payload, { signal } = {}) {
  let proxyRes = null;
  try {
    proxyRes = await fetch(BRIDGE_PROXY_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json;charset=utf-8' },
      body: JSON.stringify(payload),
      signal,
      credentials: 'same-origin',
    });
  } catch (error) {
    if (isBridgeAbortError(error)) throw abortBridgeError();
    proxyRes = null;
  }

  if (proxyRes && !shouldFallbackToDirectBridge(proxyRes.status)) {
    return proxyRes;
  }

  if (DIRECT_URL) {
    try {
      return await fetch(DIRECT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        signal,
        credentials: 'omit',
        mode: 'cors',
      });
    } catch (error) {
      if (isBridgeAbortError(error)) throw abortBridgeError();
      throw error;
    }
  }

  if (proxyRes) return proxyRes;

  const err = new Error(
    'Chưa cấu hình bridge (proxy /api/sheet-bridge hoặc VITE_SHEET_BRIDGE_URL).'
  );
  err.status = 503;
  throw err;
}

async function postBridgeOnce(body, { signal } = {}) {
  const idToken = getGoogleIdToken();
  if (!idToken) {
    const err = new Error('Cần đăng nhập Google để đồng bộ Sheet.');
    err.status = 401;
    throw err;
  }
  if (signal?.aborted) throw abortBridgeError();

  let response = null;
  let lastNetworkError = null;
  const payloadBase = { ...body };

  for (let attempt = 1; attempt <= BRIDGE_FETCH_MAX_ATTEMPTS; attempt += 1) {
    if (signal?.aborted) throw abortBridgeError();
    const token = getGoogleIdToken() || idToken;
    if (!token) {
      const err = new Error('Cần đăng nhập Google để đồng bộ Sheet.');
      err.status = 401;
      throw err;
    }
    try {
      response = await fetchBridgeResponse({ ...payloadBase, idToken: token }, { signal });
    } catch (error) {
      if (isBridgeAbortError(error)) throw abortBridgeError();
      lastNetworkError = error;
      if (attempt >= BRIDGE_FETCH_MAX_ATTEMPTS || !isRetryableBridgeNetworkError(error)) {
        throw networkBridgeError(error);
      }
      await sleepMs(bridgeRetryDelayMs(attempt - 1), signal);
      continue;
    }

    if ([429, 502, 503].includes(response.status) && attempt < BRIDGE_FETCH_MAX_ATTEMPTS) {
      await sleepMs(bridgeRetryDelayMs(attempt - 1), signal);
      continue;
    }
    break;
  }

  if (!response) {
    throw networkBridgeError(lastNetworkError);
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    if (/<!DOCTYPE html/i.test(text) || /ppConfig/i.test(text)) {
      throw networkBridgeError(new Error('Bridge trả HTML thay vì JSON'));
    }
    data = { error: text || 'Phản hồi không hợp lệ.' };
  }
  if (!response.ok || data?.error) {
    const err = new Error(normalizeBridgeError(data?.error) || `Lỗi bridge (${response.status}).`);
    err.status = response.status;
    // HTML/CORS/proxy-upstream tạm → soft; message nghiệp vụ 401/403 giữ nguyên.
    if (response.status === 502 || response.status === 0 || response.status === 503) {
      err.code = 'BRIDGE_NETWORK';
    }
    throw err;
  }
  return data;
}

async function postBridge(body, opts = {}) {
  return enqueueBridgeJob(() => postBridgeOnce(body, opts));
}

export const sheetBridge = {
  async getProfile(spreadsheetId, opts) {
    return postBridge({ action: 'getProfile', spreadsheetId }, opts);
  },
  async pull(spreadsheetId, opts) {
    return postBridge({ action: 'pull', spreadsheetId }, opts);
  },
  async push(spreadsheetId, tabs, opts) {
    return postBridge({ action: 'push', spreadsheetId, tabs }, opts);
  },
  async bootstrap(spreadsheetId, tabs, opts) {
    return postBridge({ action: 'bootstrap', spreadsheetId, tabs }, opts);
  },
  async discoverKhoas({ catalogSpreadsheetId, offset = 0, limit = 40 }, opts) {
    return postBridge({
      action: 'discoverKhoas',
      catalogSpreadsheetId,
      offset,
      limit,
    }, opts);
  },
};
