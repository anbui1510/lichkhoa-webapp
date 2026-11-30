import { getGoogleIdToken } from './googleIdToken';
import {
  BRIDGE_FETCH_MAX_ATTEMPTS,
  bridgeRetryDelayMs,
  isBridgeAbortError,
  isRetryableBridgeNetworkError,
  sleepMs,
} from './bridgeRetry';
import { enqueueBridgeJob } from './bridgeQueue';

export {
  BRIDGE_FETCH_MAX_ATTEMPTS,
  BRIDGE_FETCH_BASE_DELAY_MS,
  bridgeRetryDelayMs,
  isBridgeAbortError,
  isRetryableBridgeNetworkError,
  sleepMs,
  localStoreHasUsableSheetCache,
} from './bridgeRetry';

const BRIDGE_URL = import.meta.env.VITE_SHEET_BRIDGE_URL || '';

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
      '(2) Tài khoản → kiểm tra link Sheet (chỉ URL/ID Tim mạch); ' +
      '(3) Cloudflare VITE_GOOGLE_CLIENT_ID khớp OAuth Web trên Google Cloud.'
    );
  }
  if (/spreadsheetId không hợp lệ/i.test(msg)) return msg;
  if (/UrlFetchApp\.fetch|script\.external_request/i.test(msg)) {
    return (
      'Bridge chưa có quyền UrlFetchApp (xác thực Google token). Mở GET bridge trên trình duyệt chỉ kiểm tra sống — ' +
      'không thay bước này. IT (Gmail deploy): Apps Script → dán appsscript.json (scope script.external_request) → ' +
      'chọn hàm authorizeBridgeAllOnce → Chạy → Cho phép → Deploy → Manage → Edit → New version (Execute as: Me). ' +
      'Chi tiết: docs/SETUP-BRIDGE-IT-ONCE.md mục 5b.'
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

async function postBridgeOnce(body, { signal } = {}) {
  if (!BRIDGE_URL) {
    const err = new Error('Chưa cấu hình VITE_SHEET_BRIDGE_URL.');
    err.status = 503;
    throw err;
  }
  const idToken = getGoogleIdToken();
  if (!idToken) {
    const err = new Error('Cần đăng nhập Google để đồng bộ Sheet.');
    err.status = 401;
    throw err;
  }
  if (signal?.aborted) throw abortBridgeError();

  let response = null;
  let lastNetworkError = null;

  for (let attempt = 1; attempt <= BRIDGE_FETCH_MAX_ATTEMPTS; attempt += 1) {
    if (signal?.aborted) throw abortBridgeError();
    const token = getGoogleIdToken() || idToken;
    if (!token) {
      const err = new Error('Cần đăng nhập Google để đồng bộ Sheet.');
      err.status = 401;
      throw err;
    }
    try {
      response = await fetch(BRIDGE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...body, idToken: token }),
        signal,
        credentials: 'omit',
        mode: 'cors',
      });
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
    // Google hay trả HTML 403 (không CORS) → fetch đã throw; nếu lọt được HTML thì coi mạng tạm.
    if (/<!DOCTYPE html/i.test(text) || /ppConfig/i.test(text)) {
      throw networkBridgeError(new Error('Bridge trả HTML thay vì JSON'));
    }
    data = { error: text || 'Phản hồi không hợp lệ.' };
  }
  if (!response.ok || data?.error) {
    const err = new Error(normalizeBridgeError(data?.error) || `Lỗi bridge (${response.status}).`);
    err.status = response.status;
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
  /** F-307 — sổ đã nhớ theo email (máy mới, không cần spreadsheetId). */
  async resolveMySheets(opts) {
    return postBridge({ action: 'resolveMySheets' }, opts);
  },
};
