/**
 * F-218 / BR-304-02 — push bridge bỏ tab quan trọng thì báo lỗi (không im lặng chỉ local).
 * @param {{ written?: string[], skipped?: string[] } | null | undefined} res
 * @param {object} store
 */
export function assertCriticalSheetTabsWritten(res, store) {
  const skipped = Array.isArray(res?.skipped) ? res.skipped : [];
  const written = Array.isArray(res?.written) ? res.written : [];
  const dept = store?.departments?.[0];
  if (skipped.includes('NhanSu') && dept?.staff?.length) {
    const err = new Error(
      'Không ghi được tab NhanSu (thiếu quyền staff trên bridge). Kiểm tra accessRole / access_staff.'
    );
    err.status = 403;
    throw err;
  }
  if (skipped.includes('Task') && dept?.tasks?.length) {
    const err = new Error(
      'Không ghi được tab Task (thiếu quyền tasks trên bridge). Trong NhanSu đặt access_tasks = edit, rồi lưu lại task.'
    );
    err.status = 403;
    throw err;
  }
  if (written.length && !written.includes('Task') && !skipped.includes('Task') && dept?.tasks?.length) {
    const err = new Error(
      'Push Sheet không gồm tab Task — kiểm tra quyền access_tasks = edit và thử Đồng bộ lại.'
    );
    err.status = 403;
    throw err;
  }
}
