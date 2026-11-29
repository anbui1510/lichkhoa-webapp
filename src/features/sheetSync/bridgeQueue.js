/**
 * F-304 — xếp hàng POST bridge tuần tự + khoảng cách tối thiểu.
 * Tránh stampede Apps Script khi F5 / đăng nhập (cold start + rate limit → Failed to fetch).
 */

let tail = Promise.resolve();
let lastStartedAt = 0;
const MIN_GAP_MS = 350;

function waitGap() {
  const wait = Math.max(0, MIN_GAP_MS - (Date.now() - lastStartedAt));
  if (wait <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, wait));
}

/** Chạy `fn` sau các job trước; `fn` nhận không tham số, trả Promise. */
export function enqueueBridgeJob(fn) {
  const run = tail.then(async () => {
    await waitGap();
    lastStartedAt = Date.now();
    return fn();
  });
  // Giữ chuỗi sống kể cả khi job fail.
  tail = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}
