/**
 * F-307 — quyết định sau resolveMySheets (máy mới, chưa local sheet).
 * @returns {'skip'|'empty'|'auto'|'pick'}
 */
export function pickRememberedSheetsAction(list, { hasStoredSheet = false, fromQuery = false } = {}) {
  if (hasStoredSheet || fromQuery) return 'skip';
  const n = Array.isArray(list) ? list.length : 0;
  if (n === 0) return 'empty';
  if (n === 1) return 'auto';
  return 'pick';
}
