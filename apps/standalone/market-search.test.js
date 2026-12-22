import { afterEach, expect, it, vi } from 'vitest';
import { articles, exchange } from './market-search.js';
import worker from './report-files.js';

const xml = '<rss><item><title><![CDATA[Lãi suất &amp; tỷ giá]]></title><link>https://cafef.vn/abc</link><pubDate>Tue, 22 Dec 2026 10:00:00 +0700</pubDate><description>Thông tin</description></item></rss>';
const route = 'https://reports.felixhome.tech/api/market-search?topic=rates';
const env = { SUPABASE_URL: 'https://db.example' };
const headers = () => ({ authorization: 'Bearer ' + crypto.randomUUID(), apikey: crypto.randomUUID() });
afterEach(() => vi.unstubAllGlobals());

it('chỉ lấy bảng lãi suất từ địa chỉ cố định và báo lỗi nếu thiếu bảng', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json('user')).mockResolvedValueOnce(new Response('<html></html>'));
  vi.stubGlobal('fetch', fetcher);
  const url = route.replace('rates', 'deposits&channel=online&q=private');
  const res = await worker.fetch(new Request(url, { headers: headers() }), env);
  expect(res.status).toBe(502);
  expect(fetcher.mock.calls[1][0]).toBe('https://24hmoney.vn/lai-suat-gui-ngan-hang');
  expect(fetcher.mock.calls[1][1].headers).toBeUndefined();
});

it('kiểm tra quyền trước khi tìm và không chuyển thông tin đăng nhập, câu hỏi ra ngoài', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(null)).mockResolvedValueOnce(Response.json('user'))
    .mockImplementation(async () => new Response(xml));
  vi.stubGlobal('fetch', fetcher);
  expect((await worker.fetch(new Request(route), env)).status).toBe(401);
  expect((await worker.fetch(new Request(route, { headers: headers() }), env)).status).toBe(403);
  const res = await worker.fetch(new Request(route + '&q=private', { headers: headers() }), env);
  expect((await res.json()).items).toHaveLength(1);
  for (const [url, opts] of fetcher.mock.calls.slice(2)) {
    expect(url).not.toContain('private');
    expect(Object.keys(opts.headers)).toEqual(['Accept']);
    expect(opts.redirect).toBe('manual');
  }
});
it('không theo chuyển hướng đến nguồn khác và báo lỗi khi không lấy được tin', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json('user'))
    .mockImplementation(async () => Response.redirect('https://example.org'));
  vi.stubGlobal('fetch', fetcher);
  const res = await worker.fetch(new Request(route, { headers: headers() }), env);
  expect(res.status).toBe(502);
  expect((await res.json()).message).toContain('HTTP 302');
  expect(fetcher.mock.calls.some(([url]) => url.includes('example.org'))).toBe(false);
});
it('chặn liên kết lạ và giải mã tiêu đề', () => {
  expect(articles(xml, 'CafeF', /lãi/)[0].title).toBe('Lãi suất & tỷ giá');
  expect(articles(xml.replace('cafef.vn','cafef.vn.example'), 'CafeF', /lãi/)).toEqual([]);
});
it('quy đổi đúng giờ Việt Nam và phân biệt ba mức tỷ giá', () => {
  const [item] = exchange('<DateTime>12/22/2026 8:49:41 PM</DateTime><Exrate CurrencyCode="USD" Buy="25,860.00" Transfer="25,890.00" Sell="26,270.00" />', 'USD');
  expect(new Date(item.time).toISOString()).toBe('2026-12-22T13:49:41.000Z');
  expect(item.title).toContain('mua tiền mặt 25.860, mua chuyển khoản 25.890, bán 26.270');
});
