import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pickRememberedSheetsAction } from '../src/features/sheetSync/rememberedSheets.js';

describe('F-307 remembered sheets', () => {
  it('TC-F307-01: 1 khoa → auto', () => {
    assert.equal(
      pickRememberedSheetsAction([{ spreadsheetId: 'a'.repeat(44) }]),
      'auto'
    );
  });

  it('TC-F307-02: ≥2 khoa → pick', () => {
    assert.equal(
      pickRememberedSheetsAction([
        { spreadsheetId: 'a'.repeat(44) },
        { spreadsheetId: 'b'.repeat(44) },
      ]),
      'pick'
    );
  });

  it('TC-F307-03: 0 khoa → empty', () => {
    assert.equal(pickRememberedSheetsAction([]), 'empty');
  });

  it('TC-F307-04: đã có local / ?sheet= → skip', () => {
    assert.equal(
      pickRememberedSheetsAction([{ spreadsheetId: 'a'.repeat(44) }], { hasStoredSheet: true }),
      'skip'
    );
    assert.equal(
      pickRememberedSheetsAction([{ spreadsheetId: 'a'.repeat(44) }], { fromQuery: true }),
      'skip'
    );
  });
});
