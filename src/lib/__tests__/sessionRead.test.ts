import { expect, it, vi } from 'vitest';
import { createSessionRead } from '../sessionRead';

const base = 'https://crm.example';
const url = base + '/rest/v1/BusinessResultSheets';
const session = (access_token: string, id = 'a') => ({ access_token, user: { id } });
const options = (token: string) => ({ headers: { authorization: 'Bearer ' + token } });

function setup(status = 200) {
  const read = vi.fn(async () => session('next'));
  const send = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status }));
  const guard = createSessionRead(base, 'anon', read, send);
  guard.observe(session('old'));
  return { ...guard, read, send };
}

it('đọc lại phiên một lần khi nhiều truy vấn cùng thiếu phiên', async () => {
  const { request, read, send } = setup();
  await Promise.all(Array.from({ length: 8 }, () => request(url, options('anon'))));
  expect(read).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(8);
  for (const [, init] of send.mock.calls) {
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer next');
  }
});

it('chỉ thử lại một lần khi 401 và phiên đã được gia hạn', async () => {
  const { request, send } = setup(401);
  expect((await request(url, options('old'))).status).toBe(401);
  expect(send).toHaveBeenCalledTimes(2);
});

it('không lặp lại khi phiên vẫn như cũ', async () => {
  const { request, read, send } = setup(401);
  read.mockResolvedValue(session('old'));
  await request(url, options('old'));
  expect(send).toHaveBeenCalledTimes(1);
});

it.each([null, session('other', 'b')])('dừng khi đăng xuất hoặc chuyển người dùng %j', async next => {
  const { request, observe, send } = setup();
  const task = request(url, options('anon'));
  observe(next);
  await expect(task).rejects.toThrow('phiên CRM');
  expect(send).not.toHaveBeenCalled();
});

it('không gửi ẩn danh khi mất kết nối với CRM', async () => {
  const { request, read, send } = setup();
  read.mockRejectedValueOnce(Error('offline'));
  await expect(request(url, options('anon'))).rejects.toThrow('offline');
  expect(send).not.toHaveBeenCalled();
  expect((await request(url, options('anon'))).status).toBe(200);
});

it.each(['POST', 'PATCH', 'DELETE', 'PUT'])('không gửi lại %s', async method => {
  const { request, send, read } = setup(401);
  await request(url, { ...options('old'), method });
  expect(send).toHaveBeenCalledTimes(1);
  expect(read).not.toHaveBeenCalled();
});

it('giữ nguyên 403, không thay phiên cho tên miền ngoài hoặc Auth', async () => {
  const { request, read } = setup(403);
  expect((await request(url, options('old'))).status).toBe(403);
  await request('https://other.example/rest/v1/', options('anon'));
  await request(base + '/auth/v1/user', options('anon'));
  expect(read).not.toHaveBeenCalled();
});
