/**
 * Xác thực Google ID token phía Cloudflare (không cần UrlFetchApp trên Apps Script).
 */

export async function verifyGoogleIdToken(idToken, expectedAud = '') {
  const token = String(idToken || '').trim();
  if (!token) {
    const err = new Error('Thiếu idToken.');
    err.status = 401;
    throw err;
  }
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`,
    { method: 'GET' }
  );
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok || !data) {
    let hint = 'Google token không hợp lệ.';
    if (data?.error_description) hint = String(data.error_description);
    else if (data?.error) hint = String(data.error);
    if (/^invalid value$/i.test(hint)) {
      hint =
        'Token Google hết hạn hoặc sai Client ID — đăng xuất web, đăng nhập lại Google; ' +
        'VITE_GOOGLE_CLIENT_ID phải trùng OAuth Web client.';
    }
    const err = new Error(hint);
    err.status = 401;
    throw err;
  }
  const aud = String(expectedAud || '').trim();
  if (aud && data.aud && data.aud !== aud) {
    const err = new Error('Token không khớp Client ID OAuth (aud). Kiểm tra VITE_GOOGLE_CLIENT_ID.');
    err.status = 401;
    throw err;
  }
  if (!data.email || String(data.email_verified) !== 'true') {
    const err = new Error('Email Google chưa xác minh hoặc thiếu trong token.');
    err.status = 401;
    throw err;
  }
  return String(data.email).toLowerCase();
}
