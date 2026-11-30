import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('F-304/F-308 proxy token verify wiring', () => {
  it('TC-F304-52: Pages Function + Code.gs có nhánh proxySecret', () => {
    const fn = readFileSync(path.join(root, 'functions/api/sheet-bridge.js'), 'utf8');
    const gs = readFileSync(path.join(root, 'google-apps-script/Code.gs'), 'utf8');
    assert.match(fn, /verifyGoogleIdToken/);
    assert.match(fn, /SHEET_BRIDGE_PROXY_SECRET/);
    assert.match(gs, /resolveRequestEmail_/);
    assert.match(gs, /BRIDGE_PROXY_SECRET/);
    assert.match(gs, /verifiedEmail/);
  });
});
