import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bridgeRetryDelayMs,
  isBridgeAbortError,
  isCloudMetaFresh,
  isRetryableBridgeNetworkError,
  localStoreHasUsableSheetCache,
  shouldFallbackToDirectBridge,
  BRIDGE_FETCH_BASE_DELAY_MS,
  SHEET_CACHE_FRESH_MS,
} from '../src/features/sheetSync/bridgeRetry.js';

describe('F-304 bridge retry helpers', () => {
  it('TC-F304-45a: network TypeError / Failed to fetch là retryable', () => {
    assert.equal(isRetryableBridgeNetworkError(new TypeError('Failed to fetch')), true);
    assert.equal(
      isRetryableBridgeNetworkError(
        Object.assign(new Error('NetworkError when attempting to fetch resource.'), { name: 'NetworkError' })
      ),
      true
    );
    assert.equal(isRetryableBridgeNetworkError(new Error('Invalid Value')), false);
  });

  it('TC-F304-45b: AbortError không retry / không báo URL sai', () => {
    const aborted = Object.assign(new Error('aborted'), { name: 'AbortError' });
    assert.equal(isBridgeAbortError(aborted), true);
    assert.equal(isRetryableBridgeNetworkError(aborted), false);
  });

  it('TC-F304-45c: delay exponential', () => {
    assert.equal(bridgeRetryDelayMs(0), BRIDGE_FETCH_BASE_DELAY_MS);
    assert.equal(bridgeRetryDelayMs(1), BRIDGE_FETCH_BASE_DELAY_MS * 2);
    assert.equal(bridgeRetryDelayMs(2), BRIDGE_FETCH_BASE_DELAY_MS * 4);
  });

  it('TC-F304-47: local cache usable khi có staff/tasks', () => {
    assert.equal(localStoreHasUsableSheetCache({ departments: [{ staff: [{ id: 'a' }] }] }), true);
    assert.equal(localStoreHasUsableSheetCache({ departments: [{ tasks: [{ id: 't' }] }] }), true);
    assert.equal(localStoreHasUsableSheetCache({ departments: [{ staff: [], tasks: [] }] }), false);
    assert.equal(localStoreHasUsableSheetCache(null), false);
  });

  it('TC-F304-48: cloud meta fresh trong cửa sổ TTL', () => {
    const now = Date.parse('2026-11-29T12:00:00.000Z');
    assert.equal(isCloudMetaFresh('2026-11-29T11:50:00.000Z', SHEET_CACHE_FRESH_MS, now), true);
    assert.equal(isCloudMetaFresh('2026-11-29T11:00:00.000Z', SHEET_CACHE_FRESH_MS, now), false);
    assert.equal(isCloudMetaFresh('', SHEET_CACHE_FRESH_MS, now), false);
  });
});

describe('F-304 sheet bridge proxy helpers', () => {
  it('TC-F304-49: 404/405 → fallback direct; 200/502 giữ proxy', () => {
    assert.equal(shouldFallbackToDirectBridge(404), true);
    assert.equal(shouldFallbackToDirectBridge(405), true);
    assert.equal(shouldFallbackToDirectBridge(200), false);
    assert.equal(shouldFallbackToDirectBridge(502), false);
    assert.equal(shouldFallbackToDirectBridge(503), false);
  });

  it('TC-F304-50: BRIDGE_NETWORK là retryable (never-spam nền)', () => {
    const err = Object.assign(new Error('tmp'), { code: 'BRIDGE_NETWORK' });
    assert.equal(isRetryableBridgeNetworkError(err), true);
  });
});
