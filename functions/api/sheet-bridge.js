/**
 * F-304 / F-308 — same-origin proxy → Apps Script.
 * 1) Hết CORS browser→script.google.com
 * 2) Xác thực Google idToken tại đây → gửi verifiedEmail + proxySecret
 *    → Apps Script không cần UrlFetchApp (hết lỗi authorizeBridgeAllOnce).
 *
 * Env:
 * - VITE_SHEET_BRIDGE_URL / SHEET_BRIDGE_URL
 * - SHEET_BRIDGE_PROXY_SECRET (khuyến nghị) — trùng Script Property BRIDGE_PROXY_SECRET
 * - VITE_GOOGLE_CLIENT_ID (aud check)
 */

import { verifyGoogleIdToken } from '../lib/verifyGoogleIdToken.js';

function bridgeTarget(env) {
  return String(env?.SHEET_BRIDGE_URL || env?.VITE_SHEET_BRIDGE_URL || '').trim();
}

function proxySecret(env) {
  return String(env?.SHEET_BRIDGE_PROXY_SECRET || env?.BRIDGE_PROXY_SECRET || '').trim();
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

  let payload = {};
  try {
    payload = bodyText ? JSON.parse(bodyText) : {};
  } catch {
    return Response.json({ error: 'Body không phải JSON.' }, { status: 400 });
  }

  const secret = proxySecret(context.env);
  if (secret) {
    try {
      const email = await verifyGoogleIdToken(
        payload.idToken,
        context.env.VITE_GOOGLE_CLIENT_ID || context.env.GOOGLE_CLIENT_ID || ''
      );
      payload = {
        ...payload,
        verifiedEmail: email,
        proxySecret: secret,
      };
    } catch (error) {
      return Response.json(
        { error: error?.message || 'Token Google không hợp lệ.' },
        { status: error?.status || 401 }
      );
    }
  }

  try {
    const upstream = await fetch(target, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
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
