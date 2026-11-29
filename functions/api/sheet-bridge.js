/**
 * F-304 — same-origin proxy → Apps Script Web App.
 * Tránh CORS / HTML 403 từ script.google.com khi browser fetch trực tiếp.
 *
 * Cloudflare Pages: file này → route POST /api/sheet-bridge
 * Env: SHEET_BRIDGE_URL (ưu tiên) hoặc VITE_SHEET_BRIDGE_URL (đã có sẵn trên CF).
 */

function bridgeTarget(env) {
  return String(env?.SHEET_BRIDGE_URL || env?.VITE_SHEET_BRIDGE_URL || '').trim();
}

export async function onRequestPost(context) {
  const target = bridgeTarget(context.env);
  if (!target) {
    return Response.json(
      { error: 'Chưa cấu hình SHEET_BRIDGE_URL / VITE_SHEET_BRIDGE_URL trên Cloudflare Pages.' },
      { status: 503 }
    );
  }

  let bodyText = '';
  try {
    bodyText = await context.request.text();
  } catch {
    return Response.json({ error: 'Body không hợp lệ.' }, { status: 400 });
  }

  try {
    const upstream = await fetch(target, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: bodyText,
      redirect: 'follow',
    });
    const text = await upstream.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      return Response.json(
        {
          error:
            'Bridge trả HTML thay vì JSON (Google chặn hoặc Who has access chưa phải Anyone). ' +
            'IT: Apps Script → Deploy → Manage → Edit → Who has access = Anyone; Execute as = Me.',
        },
        { status: 502 }
      );
    }
    const status = data?.error
      ? (upstream.status >= 400 ? upstream.status : 400)
      : (upstream.ok ? 200 : upstream.status);
    return new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch (error) {
    return Response.json(
      { error: error?.message || 'Proxy không gọi được Apps Script.' },
      { status: 502 }
    );
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  });
}
