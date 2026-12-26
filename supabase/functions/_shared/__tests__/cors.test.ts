import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ALLOWED_ORIGINS,
  buildCorsHeaders,
  isAllowedOrigin,
  parseAllowedOrigins,
} from '../cors';

function reqWithOrigin(origin?: string): Request {
  const headers: Record<string, string> = {};
  if (origin !== undefined) headers.Origin = origin;
  return new Request('https://fixture.local/functions/v1/test', { method: 'POST', headers });
}

describe('_shared/cors', () => {
  it('cho phép đủ 5 miền *.felixhome.tech và localhost/127.0.0.1 khi không đặt ALLOWED_ORIGINS', () => {
    expect(DEFAULT_ALLOWED_ORIGINS).toEqual([
      'https://crm.felixhome.tech',
      'https://office.felixhome.tech',
      'https://docs.felixhome.tech',
      'https://tracuu.felixhome.tech',
      'https://reports.felixhome.tech',
    ]);

    for (const origin of [
      ...DEFAULT_ALLOWED_ORIGINS,
      'http://localhost:5173',
      'http://localhost:25100',
      'http://127.0.0.1:5173',
      'http://localhost',
      'http://127.0.0.1',
    ]) {
      expect(isAllowedOrigin(origin), origin).toBe(true);
      const headers = buildCorsHeaders(reqWithOrigin(origin));
      expect(headers['Access-Control-Allow-Origin']).toBe(origin);
      expect(headers.Vary).toBe('Origin');
    }
  });

  it('từ chối origin lạ, subdomain giả mạo, null, * và không bao giờ trả Access-Control-Allow-Origin: *', () => {
    for (const bad of [
      'https://evil.example',
      'https://crm.felixhome.tech.evil.com',
      'http://crm.felixhome.tech',
      'http://localhost.evil.com:5173',
      'https://localhost:5173',
      'http://localhost:99999',
      'null',
      '*',
      '',
    ]) {
      expect(isAllowedOrigin(bad), bad).toBe(false);
      const headers = buildCorsHeaders(reqWithOrigin(bad));
      expect(headers['Access-Control-Allow-Origin']).toBeUndefined();
      expect(headers.Vary).toBe('Origin');
    }

    const noOrigin = buildCorsHeaders(reqWithOrigin());
    expect(noOrigin['Access-Control-Allow-Origin']).toBeUndefined();
    expect(noOrigin.Vary).toBe('Origin');
  });

  it('ưu tiên danh sách ALLOWED_ORIGINS tùy chỉnh và bỏ qua giá trị wildcard * hoặc null', () => {
    const custom = ' https://crm.felixhome.tech/ , *, null , https://staging.felixhome.tech ';
    expect(parseAllowedOrigins(custom)).toEqual([
      'https://crm.felixhome.tech',
      'https://staging.felixhome.tech',
    ]);

    expect(isAllowedOrigin('https://staging.felixhome.tech', { allowedOrigins: custom })).toBe(true);
    expect(isAllowedOrigin('https://docs.felixhome.tech', { allowedOrigins: custom })).toBe(false);
    expect(isAllowedOrigin('http://localhost:5173', { allowedOrigins: custom })).toBe(false);
    expect(isAllowedOrigin('http://localhost:5173', { allowedOrigins: custom, allowLocalhost: true })).toBe(true);
  });

  it('hỗ trợ tùy chọn methods, allowHeaders và Cache-Control: no-store', () => {
    const headers = buildCorsHeaders(reqWithOrigin('https://crm.felixhome.tech'), {
      methods: 'POST, OPTIONS',
      allowHeaders: 'authorization, content-type',
      noStore: true,
    });
    expect(headers).toEqual({
      'Access-Control-Allow-Origin': 'https://crm.felixhome.tech',
      'Access-Control-Allow-Headers': 'authorization, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      Vary: 'Origin',
      'Cache-Control': 'no-store',
    });

    const withoutNoStore = buildCorsHeaders(reqWithOrigin('https://crm.felixhome.tech'));
    expect(withoutNoStore['Cache-Control']).toBeUndefined();
  });
});
