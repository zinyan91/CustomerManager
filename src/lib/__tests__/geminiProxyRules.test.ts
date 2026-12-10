import { describe, expect, it } from 'vitest';
import { canUseAntigravity, validateProxyTarget } from '../../../supabase/functions/gemini-proxy/rules';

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

  it('chỉ cấp quyền theo tài khoản hoặc cấu hình toàn hệ thống', () => {
    expect(canUseAntigravity('owner', 'owner', false)).toBe(true);
    expect(canUseAntigravity('another', 'owner', false)).toBe(false);
    expect(canUseAntigravity('another', undefined, false)).toBe(false);
    expect(canUseAntigravity('another', undefined, true)).toBe(true);
  });
});
