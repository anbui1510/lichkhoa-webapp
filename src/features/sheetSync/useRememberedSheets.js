import { useCallback, useEffect, useRef, useState } from 'react';
import { hospitalCatalogEnabled } from '../../config/hospitalCatalog';
import { hasSheetPreviewSession } from '../account/previewSession';
import { getSpreadsheetId } from './sheetStorage';
import { sheetBridge } from './sheetBridge';
import { getGoogleIdToken } from './googleIdToken';
import { pickRememberedSheetsAction } from './rememberedSheets';
import { isBridgeAbortError } from './bridgeRetry';

/**
 * F-307 — khi không có catalog: sau login Google, hỏi bridge sổ đã nhớ theo email.
 */
export function useRememberedSheets({ syncAuthReady, accountEmail, onPickKhoa }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const ranRef = useRef(false);

  const runResolve = useCallback(async (force = false) => {
    if (hospitalCatalogEnabled()) {
      setChecked(true);
      return;
    }
    if (!syncAuthReady || !getGoogleIdToken()) return;
    if (hasSheetPreviewSession()) {
      setChecked(true);
      return;
    }
    if (!force && ranRef.current) return;
    ranRef.current = true;

    const hasStoredSheet = Boolean(getSpreadsheetId());
    const fromQuery = Boolean(new URLSearchParams(window.location.search).get('sheet'));
    if (hasStoredSheet || fromQuery) {
      setChecked(true);
      return;
    }

    setLoading(true);
    try {
      const data = await sheetBridge.resolveMySheets();
      const list = Array.isArray(data?.khoas) ? data.khoas : [];
      setEntries(list);
      const action = pickRememberedSheetsAction(list, { hasStoredSheet: false, fromQuery: false });
      if (action === 'auto') onPickKhoa?.(list[0]);
      else if (action === 'pick') setPickerOpen(true);
    } catch (err) {
      if (!isBridgeAbortError(err)) {
        // Bridge cũ chưa có action → coi như chưa nhớ gì; hiện banner lưu sổ.
        setEntries([]);
      }
    } finally {
      setLoading(false);
      setChecked(true);
    }
  }, [onPickKhoa, syncAuthReady]);

  useEffect(() => {
    if (hospitalCatalogEnabled() || !syncAuthReady || !accountEmail) {
      if (hospitalCatalogEnabled() || !syncAuthReady) setChecked(true);
      return undefined;
    }
    runResolve(false);
    return undefined;
  }, [syncAuthReady, accountEmail, runResolve]);

  useEffect(() => {
    ranRef.current = false;
    setEntries([]);
    setPickerOpen(false);
    setChecked(false);
  }, [accountEmail]);

  return {
    rememberedEntries: entries,
    rememberedLoading: loading,
    rememberedChecked: checked,
    rememberedPickerOpen: pickerOpen,
    setRememberedPickerOpen: setPickerOpen,
  };
}
