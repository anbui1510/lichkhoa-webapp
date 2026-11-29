/**
 * F-211 — roomTable: cột = bác sĩ tuần; hàng 1 = shortName; hàng 2–3 = tên phòng.
 */

import { asArray } from './sheetStore/tableUtils.js';
import { splitTaskCodes } from './cellOrder.js';
import { readMonthCell, sessionLabel } from './monthSchedule.js';
import { readCathCell } from './cathSchedule.js';
import { isWardAlertTask, taskAlerts } from './taskAlert.js';
import { taskForCellToken, taskForRole, taskLocksTarget } from './taskMatch.js';
import { isCoreWardDoctor } from './traineePeriod.js';

const DEFAULT_ROW_HEIGHT = 32;
const DEFAULT_COL_WIDTH = 120;

export const ROOM_LABEL_ROOM = 'Tên bệnh phòng';
export const ROOM_LABEL_PRIMARY = 'BS chính';
export const ROOM_LABEL_DEPUTY_PREFIX = 'BS phụ';
export const ROOM_LABEL_DOCTOR = 'BS';
export const ROOM_LABEL_BP_PRIMARY = 'BP chính';
export const ROOM_LABEL_BP_SUPPORT = 'BP hỗ trợ';

/** Hàng 1 = BS; hàng 2 = BP chính; hàng 3 = BP hỗ trợ (ô ghi tên phòng). */
export const DEFAULT_ROOM_LABELS = [ROOM_LABEL_DOCTOR, ROOM_LABEL_BP_PRIMARY, ROOM_LABEL_BP_SUPPORT];

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function staffNameKey(value) {
  return String(value || '').normalize('NFC').trim().toLocaleLowerCase('vi');
}

export function isRoomNameLabel(label) {
  const f = fold(label);
  return f.includes('ten benh phong') || f.includes('benh phong') || (f.includes('phong') && !f.includes('phu trach') && !f.includes('chinh') && !f.includes('phu'));
}

export function isPrimaryLabel(label) {
  const f = fold(label);
  // Chỉ «BS chính» (shape cũ) — không khớp nhãn cột «Chính» (doctor-first).
  return f.includes('bs chinh') || (f.startsWith('bs') && f.includes('chinh') && !f.includes('phu'));
}

export function isBpPrimaryRowLabel(label) {
  const f = fold(label);
  return f === 'chinh' || f === 'bp chinh' || f.startsWith('bp chinh');
}

export function isBpSupportRowLabel(label) {
  const f = fold(label);
  return f === 'ho tro' || f === 'ho-tro' || f === 'bp ho tro' || f.startsWith('bp ho tro')
    || (f.includes('ho tro') && !f.includes('bs'));
}

export function isDeputyLabel(label) {
  const f = fold(label);
  if (f.includes('phu trach')) return false;
  if (isBpSupportRowLabel(label)) return true;
  if (f.includes('ho tro') || f.includes('ho-tro') || f.includes('support')) return true;
  return f.includes('bs phu') || (f.includes('phu') && !f.includes('chinh'));
}

export function isLegacyDoctorLabel(label) {
  const f = fold(label);
  return f.includes('phu trach') || f === 'bs';
}

/** Hàng đổ / chọn tên BS (hàng đầu). */
export function isDoctorAssignmentLabel(label) {
  return isLegacyDoctorLabel(label) || isPrimaryLabel(label);
}

function staffShortNames(staffList) {
  return (staffList || []).map((person) => String(person.shortName || '').trim()).filter(Boolean);
}

function sameStaffName(a, b) {
  return staffNameKey(a) === staffNameKey(b);
}

/** True when table already uses room-centric chính/phụ rows (shape cũ). */
export function isPrimaryDeputyRoomTable(table) {
  const labels = table?.labels || [];
  if (!labels.length) return false;
  return labels.some(isPrimaryLabel) || (labels.some(isRoomNameLabel) && labels.some(isDeputyLabel));
}

/** Cột = BS; hàng 0 = shortName; hàng 1+ = tên phòng. */
export function isDoctorFirstRoomTable(table) {
  const labels = table?.labels || [];
  if (!labels.length) return false;
  if (isRoomNameLabel(labels[0])) return false;
  const head = fold(labels[0]);
  const hasRoomRows = labels.some((label) => (
    isBpPrimaryRowLabel(label) || isBpSupportRowLabel(label)
  ));
  // Nhãn mặc định BS / BP chính / BP hỗ trợ — luôn doctor-first (không migrate nhầm).
  if ((head === 'bs' || head === '' || isLegacyDoctorLabel(labels[0])) && hasRoomRows) {
    return true;
  }
  if (isPrimaryDeputyRoomTable(table)) return false;
  return isLegacyDoctorLabel(labels[0]) || String(labels[0] || '').trim() === '';
}

function padRow(row, width) {
  const next = (row || []).map((cell) => String(cell ?? ''));
  while (next.length < width) next.push('');
  return next.slice(0, width);
}

function emptyDoctorFirstTable(width = 3) {
  const w = Math.max(1, width);
  return {
    labels: DEFAULT_ROOM_LABELS.slice(),
    matrix: DEFAULT_ROOM_LABELS.map(() => Array.from({ length: w }, () => '')),
    colWidths: Array.from({ length: w }, () => DEFAULT_COL_WIDTH),
    rowHeights: DEFAULT_ROOM_LABELS.map(() => DEFAULT_ROW_HEIGHT),
  };
}

function labeledRow(matrix, labels, predicate, fallback) {
  const index = (labels || []).findIndex(predicate);
  if (index >= 0) return { index, row: matrix[index] || [] };
  return { index: fallback, row: matrix[fallback] || [] };
}

/**
 * Chuẩn hoá: hàng 1 = BS, hàng 2–3 = tên phòng. Bỏ nhãn «Tên bệnh phòng».
 * Migrate từ chính/phụ cũ: [phòng, BS chính, hỗ trợ] → [BS chính, phòng, hỗ trợ-as-phòng2].
 */
export function migrateToDoctorFirstRoomTable(table) {
  if (!table?.matrix?.length) return emptyDoctorFirstTable(3);

  const labels = (table.labels || []).map((label) => String(label ?? ''));
  const matrix = (table.matrix || []).map((row) => (row || []).map((cell) => String(cell ?? '')));
  const width = Math.max(
    1,
    ...matrix.map((row) => row.length),
    (table.colWidths || []).length,
  );

  if (isPrimaryDeputyRoomTable(table)) {
    const roomRow = padRow(labeledRow(matrix, labels, isRoomNameLabel, 0).row, width);
    const primaryRow = padRow(labeledRow(matrix, labels, isPrimaryLabel, 1).row, width);
    const deputyIdx = labels
      .map((label, index) => (isDeputyLabel(label) ? index : -1))
      .filter((index) => index >= 0)
      .sort((a, b) => a - b);
    const room2 = padRow(deputyIdx.length ? matrix[deputyIdx[0]] : [], width);
    return {
      labels: DEFAULT_ROOM_LABELS.slice(),
      matrix: [primaryRow, roomRow, room2],
      colWidths: Array.from({ length: width }, (_, i) => Number(table.colWidths?.[i]) || DEFAULT_COL_WIDTH),
      rowHeights: DEFAULT_ROOM_LABELS.map((_, i) => Number(table.rowHeights?.[i]) || DEFAULT_ROW_HEIGHT),
    };
  }

  // Đã doctor-first / legacy BS + phòng: ép 3 hàng, nhãn mặc định (xóa «Tên bệnh phòng»).
  const doctorIdx = labels.findIndex(isLegacyDoctorLabel);
  const roomIdx = labels.findIndex(isRoomNameLabel);
  const doctorRow = padRow(matrix[doctorIdx >= 0 ? doctorIdx : 0] || [], width);
  const roomRow = padRow(matrix[roomIdx >= 0 ? roomIdx : (doctorIdx === 0 ? 1 : 0)] || [], width);
  const extraRoom = padRow(
    matrix.find((_, index) => index !== (doctorIdx >= 0 ? doctorIdx : 0) && index !== (roomIdx >= 0 ? roomIdx : 1)) || [],
    width,
  );

  return {
    labels: DEFAULT_ROOM_LABELS.slice(),
    matrix: [doctorRow, roomRow, extraRoom],
    colWidths: Array.from({ length: width }, (_, i) => Number(table.colWidths?.[i]) || DEFAULT_COL_WIDTH),
    rowHeights: DEFAULT_ROOM_LABELS.map((_, i) => Number(table.rowHeights?.[i]) || DEFAULT_ROW_HEIGHT),
  };
}

/** @deprecated dùng migrateToDoctorFirstRoomTable */
export function migrateRoomTableToPrimaryDeputy(table) {
  return migrateToDoctorFirstRoomTable(table);
}

/** Nhãn cột trái: map Chính/Hỗ trợ cũ → BP chính/BP hỗ trợ; ô trống → mặc định mới. */
export function resolveRoomRowLabels(existing) {
  const prev = existing || [];
  const row1 = String(prev[0] || '').trim() || ROOM_LABEL_DOCTOR;
  const raw2 = String(prev[1] || '').trim();
  const raw3 = String(prev[2] || '').trim();
  const row2 = !raw2 || isBpPrimaryRowLabel(raw2) ? ROOM_LABEL_BP_PRIMARY : raw2;
  const row3 = !raw3 || isBpSupportRowLabel(raw3) ? ROOM_LABEL_BP_SUPPORT : raw3;
  return [row1, row2, row3];
}

/**
 * Đổ shortName staff tuần lên hàng đầu (1 cột / bác sĩ).
 * Giữ tên phòng hàng 2–3 theo cột khớp tên BS; không xóa nhãn Chính/Hỗ trợ.
 */
export function applyWeekStaffToDoctorRow(table, staffList) {
  const base = table && isDoctorFirstRoomTable(table) ? table : migrateToDoctorFirstRoomTable(table);
  const labels = resolveRoomRowLabels(base.labels);
  const names = staffShortNames(staffList);
  const labelsChanged = labels.some((label, i) => label !== String(base.labels?.[i] ?? ''));

  if (!names.length) {
    if (!labelsChanged) return base;
    return {
      ...base,
      labels,
      rowHeights: labels.map((_, index) => Number(base.rowHeights?.[index]) || DEFAULT_ROW_HEIGHT),
    };
  }

  const matrix = (base.matrix || []).map((row) => (row || []).map((cell) => String(cell ?? '')));
  while (matrix.length < 3) matrix.push([]);
  const width = Math.max(
    names.length,
    ...matrix.map((row) => row.length),
    (base.colWidths || []).length,
    0,
  );
  matrix.forEach((row) => {
    while (row.length < width) row.push('');
  });

  const doctors = matrix[0] || [];
  const used = new Set();
  const matched = names.map((name) => {
    const index = doctors.findIndex((cell, col) => !used.has(col) && sameStaffName(cell, name));
    if (index >= 0) used.add(index);
    return index;
  });
  const leftover = doctors
    .map((_, col) => col)
    .filter((col) => {
      if (used.has(col)) return false;
      return matrix.some((row, rowIndex) => rowIndex > 0 && String(row[col] || '').trim());
    });
  const sources = [...matched, ...leftover];

  const needsSync = sources.length !== doctors.length
    || sources.some((src, col) => src !== col)
    || names.some((name, col) => !sameStaffName(doctors[col], name))
    || (base.labels || [])[0] === ROOM_LABEL_ROOM
    || (base.labels || []).some(isRoomNameLabel)
    || (base.labels || []).some(isPrimaryLabel);
  if (!needsSync && !labelsChanged && sources.length === names.length) return base;

  const nextMatrix = needsSync
    ? matrix.map((row, rowIndex) => sources.map((src, col) => {
      if (rowIndex === 0) {
        return col < names.length ? names[col] : (src >= 0 ? String(row[src] ?? '') : '');
      }
      if (src < 0) return '';
      return String(row[src] ?? '');
    }))
    : matrix.map((row) => row.slice());

  return {
    ...base,
    labels,
    matrix: nextMatrix,
    colWidths: needsSync
      ? sources.map((src) => (
        src >= 0 ? Number(base.colWidths?.[src]) || DEFAULT_COL_WIDTH : DEFAULT_COL_WIDTH
      ))
      : (base.colWidths || []).slice(),
    rowHeights: labels.map((_, index) => Number(base.rowHeights?.[index]) || DEFAULT_ROW_HEIGHT),
  };
}

/** @deprecated alias — đổ vào hàng BS (đầu tiên). */
export function applyWeekStaffToPrimaryRow(table, staffList) {
  return applyWeekStaffToDoctorRow(table, staffList);
}

function splitRoomTokens(cell) {
  return String(cell || '')
    .split(/[,;/|\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * Mỗi cột BS → phòng trên BP chính / BP hỗ trợ (đổ độc lập theo cột).
 * @returns {{ doctor: string, primaryRooms: string[], supportRooms: string[], col: number }[]}
 */
export function roomColumnAssignments(roomTable) {
  if (!roomTable?.matrix?.length) return [];
  const normalized = isDoctorFirstRoomTable(roomTable)
    ? roomTable
    : migrateToDoctorFirstRoomTable(roomTable);
  const matrix = normalized.matrix || [];
  const doctorRow = matrix[0] || [];
  const chinhRow = matrix[1] || [];
  const supportRow = matrix[2] || [];
  const width = Math.max(doctorRow.length, chinhRow.length, supportRow.length, 0);
  const out = [];
  for (let col = 0; col < width; col += 1) {
    const doctor = String(doctorRow[col] || '').trim();
    if (!doctor) continue;
    out.push({
      doctor,
      primaryRooms: splitRoomTokens(chinhRow[col]),
      supportRooms: splitRoomTokens(supportRow[col]),
      col,
    });
  }
  return out;
}

/**
 * Đọc bảng doctor-first theo quy tắc BP chính / BP hỗ trợ (gom theo phòng — cảnh báo / legacy).
 * @returns {{ room: string, primary: string, deputies: string[], col: number }[]}
 */
export function roomDutiesOf(roomTable) {
  if (!roomTable?.matrix?.length) return [];
  const normalized = isDoctorFirstRoomTable(roomTable)
    ? roomTable
    : migrateToDoctorFirstRoomTable(roomTable);
  const matrix = normalized.matrix || [];
  const doctorRow = matrix[0] || [];
  const chinhRow = matrix[1] || [];
  const supportRow = matrix[2] || [];
  const width = Math.max(doctorRow.length, chinhRow.length, supportRow.length, 0);
  const byRoom = new Map();

  const ensure = (room, col) => {
    if (!byRoom.has(room)) {
      byRoom.set(room, { room, primary: '', deputies: [], col });
    }
    return byRoom.get(room);
  };

  for (let col = 0; col < width; col += 1) {
    const doctor = String(doctorRow[col] || '').trim();
    splitRoomTokens(chinhRow[col]).forEach((room) => {
      const duty = ensure(room, col);
      if (!doctor) return;
      if (!duty.primary) duty.primary = doctor;
      else if (duty.primary !== doctor && !duty.deputies.includes(doctor)) {
        duty.deputies.push(doctor);
      }
    });
    splitRoomTokens(supportRow[col]).forEach((room) => {
      const duty = ensure(room, col);
      if (!doctor) return;
      if (duty.primary && duty.primary !== doctor && !duty.deputies.includes(doctor)) {
        duty.deputies.push(doctor);
      } else if (!duty.primary && !duty.deputies.includes(doctor)) {
        duty.deputies.push(doctor);
      }
    });
  }

  return [...byRoom.values()];
}

/** Zip shape used by older callers: one entry per duty with primary as doctor. */
export function roomPairsFromDuties(duties) {
  return (duties || [])
    .filter((item) => item.room || item.primary)
    .map((item) => ({ doctor: item.primary || '', room: item.room || '' }));
}

/** Warnings for rooms that have a name but no primary doctor. */
export function missingPrimaryWarnings(roomTable) {
  return roomDutiesOf(roomTable)
    .filter((duty) => duty.room && !duty.primary)
    .map((duty) => `Bệnh phòng ${duty.room}: chưa có BS chính.`);
}

function matchStaffNames(text, staffList) {
  const found = [];
  String(text || '').split(/[,;/|\n]+/).map((item) => item.trim()).filter(Boolean).forEach((part) => {
    const key = staffNameKey(part.replace(/\([^)]*\)/g, ''));
    const hit = asArray(staffList).find((person) => (
      staffNameKey(person.shortName) === key || staffNameKey(person.name) === key
    ));
    if (hit && !found.some((person) => person.id === hit.id)) found.push(hit);
  });
  return found;
}

function cellTokens(grid, person, dayIndex, session, taskList) {
  return splitTaskCodes(grid?.[person.shortName]?.[dayIndex]?.[session], taskList);
}

function namedOnLockingRole(person, dayIndex, session, wardTask, taskList, extras) {
  const iso = extras?.days?.[dayIndex]?.iso;
  if (!iso) return false;
  const hits = (role, text) => {
    if (!taskLocksTarget(taskForRole(role, taskList), wardTask)) return false;
    return matchStaffNames(text, [person]).length > 0;
  };
  if (asArray(extras.monthRoles).some((role) => (
    hits(role, readMonthCell(extras.monthGrid, iso, role.key, session))
  ))) return true;
  return asArray(extras.cathRoles).some((role) => {
    if (!role?.key || role.key === '__cath_add__') return false;
    const text = role.source === 'local'
      ? readCathCell(extras.cathGrid, iso, role.key, session)
      : readMonthCell(extras.monthGrid, iso, role.monthKey || role.key, session);
    return hits(role, text);
  });
}

function personBlockedForWard(grid, person, dayIndex, session, wardTask, taskList, extras = {}) {
  const codes = cellTokens(grid, person, dayIndex, session, taskList);
  if (codes.some((code) => ['p', 'bu', 'ct', 'h'].includes(fold(code)))) return true;
  if (codes.some((code) => taskLocksTarget(taskForCellToken(code, taskList), wardTask))) return true;
  return namedOnLockingRole(person, dayIndex, session, wardTask, taskList, extras);
}

/** Phòng đã có trên ô BS khoa (không tính HV/Hỗ trợ — BR-211-20). */
function coreHasRoom(grid, staffList, dayIndex, session, room, taskList) {
  const needle = fold(room);
  return asArray(staffList).some((person) => (
    isCoreWardDoctor(person)
    && cellTokens(grid, person, dayIndex, session, taskList).some((code) => fold(code) === needle)
  ));
}

function hasBpTaskOwners(person, wardTask) {
  const owners = asArray(wardTask?.owners);
  if (!owners.length) return true;
  return owners.includes(person?.id);
}

/**
 * Cảnh báo thiếu BP live từ lưới tuần + bảng phòng (không cần chạy lại auto).
 * Lượt 1 BP chính → lượt 2 BP hỗ trợ; HV/Hỗ trợ không phát cảnh báo; gộp nhiều phòng một dòng.
 */
export function liveRoomShortageMessages({
  grid,
  staffList,
  days,
  sessions,
  taskList,
  roomTable,
  monthGrid,
  monthRoles,
  cathGrid,
  cathRoles,
}) {
  const wardTask = asArray(taskList).find(isWardAlertTask);
  if (!wardTask || !taskAlerts(wardTask)) return [];
  if (!roomColumnAssignments(roomTable).length) return [];
  const dayList = asArray(days);
  const sessionIds = asArray(sessions).filter(Boolean);
  const weekdaySessions = sessionIds.filter((id) => id === 'S' || id === 'C');
  const explicit = asArray(wardTask.fixedSlots).filter((slot) => (
    dayList[slot.day] && sessionIds.includes(slot.session)
  ));
  const plan = explicit.length
    ? explicit
    : [0, 1, 2, 3, 4]
      .filter((day) => dayList[day])
      .flatMap((day) => weekdaySessions.map((session) => ({ day, session })));
  const slotsByDay = new Map();
  plan.forEach((slot) => {
    const list = slotsByDay.get(slot.day) || [];
    if (!list.includes(slot.session)) list.push(slot.session);
    slotsByDay.set(slot.day, list);
  });

  const extras = { monthGrid, monthRoles, cathGrid, cathRoles, days: dayList };
  const missBuckets = new Map();
  const columns = roomColumnAssignments(roomTable);
  const primaryRoomsByName = new Map();
  columns.forEach(({ doctor, primaryRooms }) => {
    primaryRooms.forEach((room) => {
      const list = primaryRoomsByName.get(room) || [];
      list.push(doctor);
      primaryRoomsByName.set(room, list);
    });
  });

  [...primaryRoomsByName.keys()].forEach((room) => {
    const primaryPeople = (primaryRoomsByName.get(room) || [])
      .flatMap((name) => matchStaffNames(name, staffList));
    const supportPeople = columns
      .filter((col) => col.supportRooms.includes(room))
      .flatMap((col) => matchStaffNames(col.doctor, staffList));
    if (![...primaryPeople, ...supportPeople].some((person) => isCoreWardDoctor(person))) return;

    slotsByDay.forEach((useSessions, dayIndex) => {
      const day = dayList[dayIndex];
      if (!day) return;
      const missed = useSessions.filter((session) => {
        // Đã có BS khoa trên lưới → không thiếu (HV có phòng không đủ).
        if (coreHasRoom(grid, staffList, dayIndex, session, room, taskList)) return false;
        const primaryCoreOk = primaryPeople.some((person) => (
          isCoreWardDoctor(person)
          && hasBpTaskOwners(person, wardTask)
          && !personBlockedForWard(grid, person, dayIndex, session, wardTask, taskList, extras)
        ));
        if (primaryCoreOk) return false;
        const supportCoreOk = supportPeople.some((person) => (
          isCoreWardDoctor(person)
          && hasBpTaskOwners(person, wardTask)
          && !personBlockedForWard(grid, person, dayIndex, session, wardTask, taskList, extras)
        ));
        return !supportCoreOk;
      });
      if (!missed.length) return;
      const key = `${dayIndex}|${missed.join(',')}`;
      const bucket = missBuckets.get(key) || {
        dayIndex,
        sessions: missed.slice(),
        rooms: [],
        tried: new Set(),
      };
      if (!bucket.rooms.includes(room)) bucket.rooms.push(room);
      [...primaryPeople, ...supportPeople]
        .filter((person) => isCoreWardDoctor(person))
        .forEach((person) => bucket.tried.add(person.shortName));
      missBuckets.set(key, bucket);
    });
  });

  return [...missBuckets.values()].map((bucket) => {
    const day = dayList[bucket.dayIndex];
    const tried = [...bucket.tried].join(', ');
    return (
      `Bệnh phòng ${bucket.rooms.join(', ')}: không xếp được ${day.dayName} ${day.dateStr}`
      + ` (${bucket.sessions.map((id) => sessionLabel(id) || id).join(', ')})`
      + (tried ? ` — đã thử ${tried}` : '')
      + '. Cần bổ sung.'
    );
  });
}
