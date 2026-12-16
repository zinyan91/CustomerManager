import { afterEach, expect, it, vi } from 'vitest';
import worker from './report-files.js';

const base = 'https://reports.felixhome.tech/api/chat-files';
const headers = () => ({ authorization: 'Bearer ' + crypto.randomUUID(), apikey: crypto.randomUUID() });
afterEach(() => vi.unstubAllGlobals());

it('chặn khách, RBO và tệp ngoài phạm vi người dùng', async () => {
  const bucket = { get: vi.fn() };
  const query = vi.fn().mockResolvedValueOnce(Response.json(null))
    .mockResolvedValueOnce(Response.json(crypto.randomUUID())).mockResolvedValueOnce(Response.json([]));
  vi.stubGlobal('fetch', query);
  const get = h => worker.fetch(new Request(base + '/1', { headers: h }), { CHAT_FILES: bucket });
  expect((await get({})).status).toBe(401);
  expect((await get(headers())).status).toBe(403);
  expect((await get(headers())).status).toBe(404);
  expect(bucket.get).not.toHaveBeenCalled();
});

it('tải đúng dữ liệu qua mã tin, thu hồi xóa đối tượng R2', async () => {
  const user = crypto.randomUUID();
  const files = new Map();
  const bucket = {
    put: (key, bytes) => files.set(key, bytes),
    get: key => ({ body: files.get(key), size: files.get(key).byteLength }),
    delete: key => files.delete(key),
  };
  let message;
  vi.stubGlobal('fetch', async (url, init) => {
    if (url.endsWith('report_chat_user')) return Response.json(user);
    if (url.endsWith('recall_report_message')) return Response.json(message.file_key);
    if (init.method === 'POST') message = JSON.parse(init.body);
    return Response.json([message]);
  });
  const form = new FormData();
  form.append('file', new File(['Dữ liệu'], 'Hồ sơ.txt', { type: 'text/plain' }));
  form.append('reply_to', '3');
  const post = new Request(base, { method: 'POST', body: form, headers: headers() });
  post.headers.set('content-length', String((await post.clone().arrayBuffer()).byteLength));
  const env = { CHAT_FILES: bucket };
  expect((await worker.fetch(post, env)).status).toBe(200);
  expect(message.file_name).toBe('Hồ sơ.txt');
  expect(message.file_key.startsWith(user + '/')).toBe(true);
  expect(message.reply_to).toBe('3');
  const read = await worker.fetch(new Request(base + '/4', { headers: headers() }), env);
  expect(await read.text()).toBe('Dữ liệu');
  expect(read.headers.get('cache-control')).toContain('no-store');
  const removed = await worker.fetch(new Request(base + '/4', { method: 'DELETE', headers: headers() }), env);
  expect(removed.status).toBe(200);
  expect(files.size).toBe(0);
});
