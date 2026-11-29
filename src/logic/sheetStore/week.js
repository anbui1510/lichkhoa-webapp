import { WEEK_HEADERS } from './constants.js';
import { normalizeWeekStartIso } from '../weekStartNormalize.js';
import {
  normalizeWeekPublishStatus,
  WEEK_STATUS_PUBLISHED,
} from '../weekPublish.js';
import { asArray, asGridDayRows, objectsToRows, parseJsonCell, rowsToObjects } from './tableUtils.js';

function roomTablePayload(roomTable) {
  if (!roomTable?.labels?.length || !Array.isArray(roomTable.matrix)) return null;
  // Luôn đẩy labels + matrix khi có bảng (kể cả hàng phụ vừa đổi tên / mới điền),
  // để SoT Google Sheet không mất sau deploy / ẩn danh.
  return {
    labels: roomTable.labels,
    matrix: roomTable.matrix,
    colWidths: roomTable.colWidths,
    rowHeights: roomTable.rowHeights,
  };
}

function cathPayload(sheet) {
  const cathRoles = asArray(sheet?.cathRoles).filter((role) => role?.key);
  if (!cathRoles.length && (!sheet?.cathGrid || !Object.keys(sheet.cathGrid || {}).length)) {
    return null;
  }
  return {
    cathRoles,
    cathGrid: sheet?.cathGrid && typeof sheet.cathGrid === 'object' ? sheet.cathGrid : {},
  };
}

/** F-212 — publishStatus / audit lên LichTuan (SoT đa máy). */
function publishPayload(sheet) {
  const weekPublish = {};
  Object.entries(sheet?.weeks || {}).forEach(([weekStart, saved]) => {
    const key = normalizeWeekStartIso(weekStart);
    if (!key || !saved?.publishStatus) return;
    weekPublish[key] = normalizeWeekPublishStatus(saved.publishStatus);
  });
  const auditLog = Array.isArray(sheet?.auditLog) ? sheet.auditLog.slice(-40) : [];
  return {
    publishStatus: normalizeWeekPublishStatus(sheet?.publishStatus || WEEK_STATUS_PUBLISHED),
    weekPublish,
    auditLog,
  };
}

function applyPublishPayload(sheet, payload) {
  if (!payload || typeof payload !== 'object') return sheet;
  let next = { ...sheet };
  if (payload.publishStatus) {
    next.publishStatus = normalizeWeekPublishStatus(payload.publishStatus);
  }
  if (payload.weekPublish && typeof payload.weekPublish === 'object') {
    const weeks = { ...(next.weeks || {}) };
    Object.entries(payload.weekPublish).forEach(([weekStart, status]) => {
      const key = normalizeWeekStartIso(weekStart);
      if (!key || !status) return;
      weeks[key] = {
        ...(weeks[key] || {}),
        publishStatus: normalizeWeekPublishStatus(status),
      };
    });
    next.weeks = weeks;
  }
  if (Array.isArray(payload.auditLog) && payload.auditLog.length) {
    next.auditLog = payload.auditLog.slice(-40);
  }
  return next;
}

function ensureDayCell(bucket, staffId, dayIndex) {
  if (!bucket[staffId]) bucket[staffId] = [];
  while (bucket[staffId].length <= dayIndex) {
    bucket[staffId].push({ S: '', R: '', C: '', T: '' });
  }
  if (!bucket[staffId][dayIndex] || typeof bucket[staffId][dayIndex] !== 'object') {
    bucket[staffId][dayIndex] = { S: '', R: '', C: '', T: '' };
  }
  return bucket[staffId][dayIndex];
}

/** TC-F304-04 — week grid cells */
export function importWeekRows(rows) {
  const objs = rowsToObjects(rows, WEEK_HEADERS);
  const sheetMeta = new Map();
  const roomBySheet = new Map();
  const cathBySheet = new Map();
  const publishBySheet = new Map();
  const weekCells = [];

  objs.forEach((row) => {
    const type = String(row.recordType || '').trim();
    if (type === 'room_meta') {
      const sheetId = String(row.sheetId || '').trim();
      const roomTable = parseJsonCell(row.value, null);
      if (sheetId && roomTable?.labels?.length && Array.isArray(roomTable.matrix)) {
        roomBySheet.set(sheetId, roomTable);
      }
      return;
    }
    if (type === 'cath_meta') {
      const sheetId = String(row.sheetId || '').trim();
      const payload = parseJsonCell(row.value, null);
      if (sheetId && payload && typeof payload === 'object') {
        cathBySheet.set(sheetId, {
          cathRoles: asArray(payload.cathRoles),
          cathGrid: payload.cathGrid && typeof payload.cathGrid === 'object' ? payload.cathGrid : {},
        });
      }
      return;
    }
    if (type === 'publish_meta') {
      const sheetId = String(row.sheetId || '').trim();
      const payload = parseJsonCell(row.value, null);
      if (sheetId && payload && typeof payload === 'object') {
        publishBySheet.set(sheetId, payload);
      }
      return;
    }
    if (type === 'sheet_meta') {
      const sheetId = String(row.sheetId || '').trim();
      if (!sheetId) return;
      if (!sheetMeta.has(sheetId)) {
        sheetMeta.set(sheetId, {
          id: sheetId,
          name: String(row.sheetName || 'Sheet 1').trim(),
          startDate: normalizeWeekStartIso(row.startDate),
          grid: {},
          weeks: {},
        });
      }
      const sh = sheetMeta.get(sheetId);
      if (row.sheetName) sh.name = String(row.sheetName).trim();
      if (row.startDate) sh.startDate = normalizeWeekStartIso(row.startDate);
    } else if (type === 'week_cell') {
      weekCells.push(row);
    }
  });

  weekCells.forEach((row) => {
    const sheetId = String(row.sheetId || '').trim();
    const staffId = String(row.staffId || '').trim();
    const dayIndex = Number(row.dayIndex);
    const slot = String(row.slot || '').trim();
    const value = row.value ?? '';
    const weekStart = normalizeWeekStartIso(row.weekStart || row.startDate || '');
    if (!sheetId || !staffId || !Number.isFinite(dayIndex) || !slot) return;
    if (!sheetMeta.has(sheetId)) {
      sheetMeta.set(sheetId, {
        id: sheetId,
        name: 'Sheet 1',
        startDate: weekStart,
        grid: {},
        weeks: {},
      });
    }
    const sh = sheetMeta.get(sheetId);
    const activeStart = normalizeWeekStartIso(sh.startDate);
    const targetWeek = weekStart || activeStart;
    if (!targetWeek) return;
    // Chỉ đổ vào sh.grid khi weekStart khớp tuần đang mở — tuần khác vào weeks[weekStart].
    const intoActive = Boolean(activeStart && targetWeek === activeStart);
    if (intoActive) {
      ensureDayCell(sh.grid, staffId, dayIndex)[slot] = value;
      return;
    }
    if (!sh.weeks[targetWeek]) sh.weeks[targetWeek] = { grid: {} };
    ensureDayCell(sh.weeks[targetWeek].grid, staffId, dayIndex)[slot] = value;
  });

  const sheets = [...sheetMeta.values()].map((sh) => {
    let next = sh;
    const roomTable = roomBySheet.get(sh.id);
    if (roomTable) next = { ...next, roomTable };
    const cath = cathBySheet.get(sh.id);
    if (cath) next = { ...next, cathRoles: cath.cathRoles, cathGrid: cath.cathGrid };
    const publish = publishBySheet.get(sh.id);
    if (publish) next = applyPublishPayload(next, publish);
    return next;
  });
  return { sheets, activeSheetId: [...sheetMeta.keys()][0] || '' };
}

export function exportWeekRows(deptSheets) {
  const st = deptSheets || { sheets: [], activeSheetId: '' };
  const rows = [];
  asArray(st.sheets).forEach((sh) => {
    rows.push({
      recordType: 'sheet_meta',
      sheetId: sh.id,
      sheetName: sh.name,
      startDate: sh.startDate,
      weekStart: '',
      staffId: '',
      dayIndex: '',
      slot: '',
      value: '',
    });
    const pushGrid = (grid, weekStart) => {
      Object.entries(grid || {}).forEach(([staffId, days]) => {
        asGridDayRows(days).forEach((day, dayIndex) => {
          if (!day || typeof day !== 'object') return;
          ['S', 'R', 'C', 'T'].forEach((slot) => {
            const value = day[slot];
            if (value === undefined || value === null || String(value).trim() === '' || value === '0') return;
            rows.push({
              recordType: 'week_cell',
              sheetId: sh.id,
              sheetName: '',
              startDate: sh.startDate,
              weekStart: weekStart || sh.startDate,
              staffId,
              dayIndex,
              slot,
              value,
            });
          });
        });
      });
    };
    const activeStart = normalizeWeekStartIso(sh.startDate);
    pushGrid(sh.grid, sh.startDate);
    // Không export lại weeks[startDate] — tránh snapshot cũ đè live grid khi import.
    Object.entries(sh.weeks || {}).forEach(([weekStart, saved]) => {
      if (normalizeWeekStartIso(weekStart) === activeStart) return;
      pushGrid(saved?.grid, weekStart);
    });
    const roomPayload = roomTablePayload(sh.roomTable);
    if (roomPayload) {
      rows.push({
        recordType: 'room_meta',
        sheetId: sh.id,
        sheetName: '',
        startDate: '',
        weekStart: '',
        staffId: '',
        dayIndex: '',
        slot: '',
        value: JSON.stringify(roomPayload),
      });
    }
    const cath = cathPayload(sh);
    if (cath) {
      rows.push({
        recordType: 'cath_meta',
        sheetId: sh.id,
        sheetName: '',
        startDate: '',
        weekStart: '',
        staffId: '',
        dayIndex: '',
        slot: '',
        value: JSON.stringify(cath),
      });
    }
    rows.push({
      recordType: 'publish_meta',
      sheetId: sh.id,
      sheetName: '',
      startDate: '',
      weekStart: '',
      staffId: '',
      dayIndex: '',
      slot: '',
      value: JSON.stringify(publishPayload(sh)),
    });
  });
  return objectsToRows(rows, WEEK_HEADERS);
}
