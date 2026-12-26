import { describe, expect, it } from 'vitest';
import {
  MAX_PROXY_BODY_BYTES,
  canUseAntigravity,
  checkContentLength,
  checkGeminiCaller,
  isRole,
  isUserBanned,
  readBodyWithLimit,
  validateProxyTarget,
} from '../rules';

describe('gemini-proxy isUserBanned', () => {
  const now = Date.parse('2026-06-01T12:00:00Z');

  it('trả true khi banned_until nằm trong tương lai', () => {
    expect(isUserBanned('2026-06-01T12:00:01Z', now)).toBe(true);
    expect(isUserBanned('2126-01-01T00:00:00Z', now)).toBe(true);
  });

  it('trả false khi banned_until quá khứ, đúng mốc hiện tại, null, rỗng hoặc sai định dạng', () => {
    expect(isUserBanned('2026-06-01T12:00:00Z', now)).toBe(false);
    expect(isUserBanned('2025-01-01T00:00:00Z', now)).toBe(false);
    expect(isUserBanned(null, now)).toBe(false);
    expect(isUserBanned(undefined, now)).toBe(false);
    expect(isUserBanned('', now)).toBe(false);
    expect(isUserBanned('invalid', now)).toBe(false);
  });
});

describe('gemini-proxy checkGeminiCaller', () => {
  const now = Date.parse('2026-06-01T12:00:00Z');

  it('chấp nhận tài khoản không bị khóa và có vai trò hợp lệ trong UserRoles', () => {
    for (const role of ['master_admin', 'user_admin', 'user'] as const) {
      expect(isRole(role)).toBe(true);
      expect(checkGeminiCaller({ bannedUntil: null, role, nowMs: now })).toEqual({ allowed: true, role });
      expect(checkGeminiCaller({ bannedUntil: '2026-05-01T00:00:00Z', role, nowMs: now })).toEqual({ allowed: true, role });
    }
  });

  it('chặn tài khoản đang bị khóa kể cả khi có vai trò hợp lệ', () => {
    expect(checkGeminiCaller({ bannedUntil: '2026-07-01T00:00:00Z', role: 'master_admin', nowMs: now })).toMatchObject({
      allowed: false,
      status: 403,
      code: 'ACCOUNT_BANNED',
    });
  });

  it('chặn tài khoản không có dòng UserRoles hoặc vai trò không hợp lệ', () => {
    for (const role of [null, undefined, '', 'guest', 123]) {
      expect(isRole(role)).toBe(false);
      expect(checkGeminiCaller({ bannedUntil: null, role, nowMs: now })).toMatchObject({
        allowed: false,
        status: 403,
        code: 'ROLE_REQUIRED',
      });
    }
  });
});

describe('gemini-proxy validateProxyTarget & canUseAntigravity', () => {
  it('kiểm tra method/model hợp lệ và quyền Antigravity', () => {
    expect(validateProxyTarget('gemini-3.6-flash', 'streamGenerateContent')).toEqual({
      ok: true,
      model: 'gemini-3.6-flash',
      method: 'streamGenerateContent',
    });
    expect(validateProxyTarget('../bad', 'generateContent').ok).toBe(false);
    expect(canUseAntigravity('u1', 'u1', false)).toBe(true);
    expect(canUseAntigravity('u2', 'u1', false)).toBe(false);
    expect(canUseAntigravity('u2', 'u1', true)).toBe(true);
  });
});

describe('gemini-proxy body size limit (L1)', () => {
  it('chặn 413 khi Content-Length vượt quá 15 MB và cho phép từ 15 MB trở xuống', () => {
    expect(MAX_PROXY_BODY_BYTES).toBe(15 * 1024 * 1024);
    expect(checkContentLength(null)).toEqual({ ok: true });
    expect(checkContentLength(String(MAX_PROXY_BODY_BYTES))).toEqual({ ok: true });
    expect(checkContentLength(String(MAX_PROXY_BODY_BYTES + 1))).toMatchObject({
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
    });
  });

  it('readBodyWithLimit chặn cả header Content-Length lẫn stream chunked vượt giới hạn', async () => {
    const okReq = new Request('https://fixture.local/functions/v1/gemini-proxy', {
      method: 'POST',
      body: 'hello world',
    });
    const okRes = await readBodyWithLimit(okReq, 11);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(new TextDecoder().decode(okRes.body)).toBe('hello world');
    }

    const headerTooBig = new Request('https://fixture.local/functions/v1/gemini-proxy', {
      method: 'POST',
      headers: { 'Content-Length': '100' },
      body: 'tiny',
    });
    expect(await readBodyWithLimit(headerTooBig, 10)).toMatchObject({
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
    });

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(8));
        controller.enqueue(new Uint8Array(8));
        controller.close();
      },
    });
    const chunkedTooBig = new Request(
      'https://fixture.local/functions/v1/gemini-proxy',
      { method: 'POST', body: stream, duplex: 'half' } as RequestInit,
    );
    expect(await readBodyWithLimit(chunkedTooBig, 10)).toMatchObject({
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
    });
  });
});
