import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isRetryableBridgeNetworkError,
  localStoreHasUsableSheetCache,
} from '../src/features/sheetSync/bridgeRetry.js';

/**
 * TC-F304-51 — policy máy mới: không cache thì không được soft-nuốt lỗi mạng
 * (tránh UI giả «Chưa có nhân sự» khi Sheet NhanSu đã đầy).
 */
function shouldSoftSwallowBridgeNetwork({ hasCache, announce }) {
  return Boolean(hasCache) && !announce;
}

describe('F-304 empty-cache bridge error policy', () => {
  it('TC-F304-51: máy mới không cache → không soft-nuốt BRIDGE_NETWORK', () => {
    const err = Object.assign(new Error('tmp'), { code: 'BRIDGE_NETWORK' });
    assert.equal(isRetryableBridgeNetworkError(err), true);
    assert.equal(localStoreHasUsableSheetCache({ departments: [{ staff: [], tasks: [] }] }), false);
    assert.equal(shouldSoftSwallowBridgeNetwork({ hasCache: false, announce: false }), false);
    assert.equal(shouldSoftSwallowBridgeNetwork({ hasCache: true, announce: false }), true);
  });
});
