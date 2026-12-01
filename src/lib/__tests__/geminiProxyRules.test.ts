import { describe, expect, it } from 'vitest';
import {
  GEMINI_KEY_SECRET_NAME,
  buildUpstreamGeminiUrl,
  canConfigureAiKey,
  isKeyFresh,
  validateGeminiKeyInput,
  validateProxyTarget,
} from '../../../supabase/functions/gemini-proxy/rules';

describe('gemini-proxy rules', () => {
  it('chấp nhận đúng method streamGenerateContent/generateContent và model hợp lệ', () => {
    expect(validateProxyTarget('gemini-3.6-flash', 'streamGenerateContent')).toEqual({
      ok: true,
      model: 'gemini-3.6-flash',
      method: 'streamGenerateContent',
    });
    expect(validateProxyTarget('gemini-3.1-flash-lite', 'generateContent')).toEqual({
      ok: true,
      model: 'gemini-3.1-flash-lite',
      method: 'generateContent',
    });
  });

  it('chặn method lạ hoặc tên model chứa ký tự đường dẫn', () => {
    expect(validateProxyTarget('gemini-3.6-flash', 'deleteModel').ok).toBe(false);
    expect(validateProxyTarget('../secret', 'generateContent').ok).toBe(false);
    expect(validateProxyTarget('gemini/3.6', 'generateContent').ok).toBe(false);
    expect(validateProxyTarget('', 'generateContent').ok).toBe(false);
    expect(validateProxyTarget('..', 'generateContent').ok).toBe(false);
  });

  it('dựng URL đích không kèm khóa trên query string', () => {
    expect(buildUpstreamGeminiUrl('gemini-3.6-flash', 'streamGenerateContent')).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:streamGenerateContent?alt=sse',
    );
    expect(buildUpstreamGeminiUrl('gemini-3.6-flash', 'generateContent')).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent',
    );
  });

  it('kiểm tra định dạng khóa Gemini đầu vào', () => {
    expect(GEMINI_KEY_SECRET_NAME).toBe('gemini_api_key');
    expect(validateGeminiKeyInput('   ')).toEqual({ ok: false, error: 'Vui lòng nhập khóa Gemini.' });
    expect(validateGeminiKeyInput('abc')).toEqual({ ok: false, error: 'Khóa Gemini không đúng định dạng.' });
    expect(validateGeminiKeyInput('AIza fake key 12345')).toEqual({ ok: false, error: 'Khóa Gemini không đúng định dạng.' });
    expect(validateGeminiKeyInput('  AIzaSyFakeKey1234567890  ')).toEqual({
      ok: true,
      key: 'AIzaSyFakeKey1234567890',
    });
  });

  it('chỉ master_admin mới được cấu hình khóa AI', () => {
    expect(canConfigureAiKey('master_admin')).toBe(true);
    expect(canConfigureAiKey('user_admin')).toBe(false);
    expect(canConfigureAiKey('user')).toBe(false);
    expect(canConfigureAiKey(null)).toBe(false);
  });

  it('tính hạn cache khóa theo TTL', () => {
    expect(isKeyFresh(1000, 1000 + 59_999, 60_000)).toBe(true);
    expect(isKeyFresh(1000, 1000 + 60_000, 60_000)).toBe(false);
    expect(isKeyFresh(0, 1000, 60_000)).toBe(false);
  });
});
