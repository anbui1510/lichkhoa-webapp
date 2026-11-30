import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

/**
 * sessionStorage stub cho Node test (TC-F304-52).
 */
function installSessionStorage() {
  const map = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
  return map;
}

describe('F-304 google id token subscribe', () => {
  beforeEach(() => {
    installSessionStorage();
  });

  it('TC-F304-52: setGoogleIdToken báo listener', async () => {
    const {
      setGoogleIdToken,
      getGoogleIdToken,
      subscribeGoogleIdToken,
    } = await import('../src/features/sheetSync/googleIdToken.js');

    // JWT tối thiểu: header.payload.sig — payload {"exp": far future}
    const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
    const token = `eyJhbGciOiJub25lIn0.${payload}.x`;

    let seen = '';
    const unsub = subscribeGoogleIdToken((t) => {
      seen = t;
    });
    setGoogleIdToken(token);
    assert.equal(getGoogleIdToken(), token);
    assert.equal(seen, token);
    setGoogleIdToken('');
    assert.equal(getGoogleIdToken(), '');
    assert.equal(seen, '');
    unsub();
  });
});
