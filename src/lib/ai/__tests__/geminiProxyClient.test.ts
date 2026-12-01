import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

vi.mock('../../supabase', () => ({
  supabase: {
    auth: {
      getSession: h.getSession,
    },
  },
}));

import {
  buildGeminiProxyUrl,
  parseProxyErrorPayload,
  resolveGeminiProxyEndpoint,
} from '../geminiProxyClient';

describe('geminiProxyClient', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co/');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-demo-key');
    h.getSession.mockReset().mockResolvedValue({
      data: { session: { access_token: 'jwt-demo-token' } },
      error: null,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('dựng URL proxy không chứa khóa Gemini hay domain Google', () => {
    const url = buildGeminiProxyUrl('https://demo.supabase.co/', 'gemini-3.6-flash', 'streamGenerateContent');
    expect(url).toBe('https://demo.supabase.co/functions/v1/gemini-proxy?model=gemini-3.6-flash&method=streamGenerateContent');
    expect(url).not.toContain('generativelanguage.googleapis.com');
    expect(url).not.toContain('key=');
  });

  it('đọc phiên đăng nhập và dựng header Authorization + apikey', async () => {
    const ep = await resolveGeminiProxyEndpoint('gemini-3.6-flash', 'generateContent');
    expect(ep.url).toBe('https://demo.supabase.co/functions/v1/gemini-proxy?model=gemini-3.6-flash&method=generateContent');
    expect(ep.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer jwt-demo-token',
      apikey: 'anon-demo-key',
    });
  });

  it('hết phiên đăng nhập thì ném lỗi rõ ràng', async () => {
    h.getSession.mockResolvedValue({ data: { session: null }, error: null });
    await expect(resolveGeminiProxyEndpoint('gemini-3.6-flash', 'streamGenerateContent')).rejects.toThrow(
      /Phiên đăng nhập đã hết hạn/,
    );
  });

  it('tách được code và message từ các dạng payload lỗi proxy', () => {
    expect(parseProxyErrorPayload('{"error":{"code":"GEMINI_NOT_CONFIGURED","message":"Chưa kích hoạt"}}')).toEqual({
      code: 'GEMINI_NOT_CONFIGURED',
      message: 'Chưa kích hoạt',
    });
    expect(parseProxyErrorPayload('{"code":"NOT_FOUND","message":"Function not found"}')).toEqual({
      code: 'NOT_FOUND',
      message: 'Function not found',
    });
    expect(parseProxyErrorPayload('{"ok":false,"error":"Chỉ Master Admin"}')).toEqual({
      code: undefined,
      message: 'Chỉ Master Admin',
    });
    expect(parseProxyErrorPayload('not-json')).toEqual({});
  });
});
