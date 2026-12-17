import { it, expect, vi, afterEach } from 'vitest';
import worker from './appraisal-files.js';

const env = { ASSETS: { fetch: vi.fn(async () => new Response('PDF')) } };
const url = 'https://docs.felixhome.tech/appraisal/BM06.pdf';
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('yêu cầu đăng nhập', async () => {
  expect((await worker.fetch(new Request(url), env)).status).toBe(401);
  expect(env.ASSETS.fetch).not.toHaveBeenCalled();
});

it.each([[false, true, 403], [true, false, 403], [true, true, 200]])('kiểm tra quyền %s / %s', async (credit, templates, status) => {
  vi.stubGlobal('fetch', vi.fn(async path => Response.json(path.endsWith('has_module') ? credit : templates)));
  const headers = { authorization: 'Bearer ' + crypto.randomUUID(), apikey: crypto.randomUUID() };
  const result = await worker.fetch(new Request(url, { headers }), env);
  expect(result.status).toBe(status);
  expect(env.ASSETS.fetch).toHaveBeenCalledTimes(status === 200 ? 1 : 0);
});

it.each(['BM01.pdf','BM02.docx','BM03.json','BM04.pdf','BM05.docx'])('không phát hành mẫu doanh nghiệp %s', async name=>{
  expect((await worker.fetch(new Request(url.replace('BM06.pdf',name)),env)).status).toBe(404);
  expect(env.ASSETS.fetch).not.toHaveBeenCalled();
});

it.each(['BM10.pdf','BM10.docx','BM10-unicode.pdf','BM23-solo.pdf','BM11-arial.docx'])('từ chối tên tệp ngoài danh sách %s',async name=>{
  expect((await worker.fetch(new Request(url.replace('BM06.pdf',name)),env)).status).toBe(404);
});
it.each(['BM11.pdf','BM11-solo-unicode.pdf','BM22.docx','BM23-times.pdf','BM23.json'])('bảo vệ biểu mẫu mới %s',async name=>{
  expect((await worker.fetch(new Request(url.replace('BM06.pdf',name)),env)).status).toBe(401);
});
