import { describe, expect, it, vi } from 'vitest';
import { createUsernameLoginHandler, extractClientIp } from '../handler';

function makeRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('https://fixture.local/functions/v1/username-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('extractClientIp', () => {
  it('ưu tiên cf-connecting-ip rồi đến IP đầu tiên của x-forwarded-for và x-real-ip', () => {
    expect(
      extractClientIp(makeRequest({}, { 'cf-connecting-ip': '198.51.100.7', 'x-forwarded-for': '203.0.113.9, 10.0.0.1' })),
    ).toBe('198.51.100.7');
    expect(extractClientIp(makeRequest({}, { 'x-forwarded-for': ' 203.0.113.10 , 10.0.0.2 ' }))).toBe('203.0.113.10');
    expect(extractClientIp(makeRequest({}, { 'x-real-ip': '2001:db8::1' }))).toBe('2001:db8::1');
  });

  it('trả null khi thiếu header hoặc giá trị IP không hợp lệ', () => {
    expect(extractClientIp(makeRequest({}))).toBeNull();
    expect(extractClientIp(makeRequest({}, { 'x-forwarded-for': 'not-an-ip; drop table' }))).toBeNull();
    expect(extractClientIp(makeRequest({}, { 'cf-connecting-ip': '   ' }))).toBeNull();
  });
});

describe('username-login handler (M4)', () => {
  it('truyền clientIp trích từ header vào consumeAttempt', async () => {
    const consumeAttempt = vi.fn().mockResolvedValue(true);
    const resolveEmail = vi.fn().mockResolvedValue('nv01.abc123@app.local');
    const authenticate = vi.fn().mockResolvedValue({ access_token: 'tok', refresh_token: 'ref' });
    const handle = createUsernameLoginHandler({ consumeAttempt, resolveEmail, authenticate });

    const res = await handle(
      makeRequest({ username: ' NV01 ', password: 'secret-password' }, { 'x-forwarded-for': '203.0.113.42, 10.0.0.1' }),
    );
    expect(res.status).toBe(200);
    expect(consumeAttempt).toHaveBeenCalledWith('nv01', '203.0.113.42');
    expect(resolveEmail).toHaveBeenCalledWith('nv01');
    expect(authenticate).toHaveBeenCalledWith('nv01.abc123@app.local', 'secret-password');
  });

  it('trả cùng mã lỗi 401, cùng nội dung và áp sàn thời gian minFailureMs cho cả sai mật khẩu lẫn không tồn tại username', async () => {
    const deps = {
      consumeAttempt: vi.fn().mockResolvedValue(true),
      resolveEmail: vi.fn<(_u: string) => Promise<string | null>>(),
      authenticate: vi.fn().mockResolvedValue(null),
    };
    const handle = createUsernameLoginHandler(deps, { minFailureMs: 40 });

    deps.resolveEmail.mockResolvedValueOnce('nv01.abc@app.local');
    const t1 = Date.now();
    const wrongPass = await handle(makeRequest({ username: 'nv01', password: 'wrong' }, { 'cf-connecting-ip': '198.51.100.1' }));
    const d1 = Date.now() - t1;

    deps.resolveEmail.mockResolvedValueOnce(null);
    const t2 = Date.now();
    const missingUser = await handle(makeRequest({ username: 'ghost', password: 'wrong' }, { 'cf-connecting-ip': '198.51.100.1' }));
    const d2 = Date.now() - t2;

    expect(wrongPass.status).toBe(401);
    expect(missingUser.status).toBe(401);
    expect(await wrongPass.json()).toEqual(await missingUser.json());
    expect(deps.authenticate).toHaveBeenCalledTimes(2);
    expect(d1).toBeGreaterThanOrEqual(30);
    expect(d2).toBeGreaterThanOrEqual(30);
  });

  it('chặn 429 khi vượt giới hạn IP hoặc username mà không tra cứu tài khoản', async () => {
    const deps = {
      consumeAttempt: vi.fn().mockResolvedValue(false),
      resolveEmail: vi.fn(),
      authenticate: vi.fn(),
    };
    const handle = createUsernameLoginHandler(deps);

    const res = await handle(makeRequest({ username: 'nv01', password: 'secret' }, { 'cf-connecting-ip': '203.0.113.99' }));
    expect(res.status).toBe(429);
    expect(deps.consumeAttempt).toHaveBeenCalledWith('nv01', '203.0.113.99');
    expect(deps.resolveEmail).not.toHaveBeenCalled();
    expect(deps.authenticate).not.toHaveBeenCalled();
  });

  it('áp dụng CORS allowlist + Vary: Origin + Cache-Control: no-store, không trả * cho origin lạ', async () => {
    const deps = {
      consumeAttempt: vi.fn().mockResolvedValue(true),
      resolveEmail: vi.fn().mockResolvedValue('nv01@app.local'),
      authenticate: vi.fn().mockResolvedValue({ access_token: 'tok' }),
    };
    const handle = createUsernameLoginHandler(deps);

    const allowed = await handle(
      makeRequest({ username: 'nv01', password: 'secret' }, { Origin: 'https://crm.felixhome.tech' }),
    );
    expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe('https://crm.felixhome.tech');
    expect(allowed.headers.get('Vary')).toBe('Origin');
    expect(allowed.headers.get('Cache-Control')).toBe('no-store');

    const evilPreflight = await handle(
      new Request('https://fixture.local/functions/v1/username-login', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example' },
      }),
    );
    expect(evilPreflight.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(evilPreflight.headers.get('Vary')).toBe('Origin');
    expect(evilPreflight.headers.get('Cache-Control')).toBe('no-store');
  });
});
