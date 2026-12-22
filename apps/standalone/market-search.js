import { marketTopics, sourceUrl } from '../../src/lib/ai/marketSearch.ts';
import { comparisonUrl, depositSource, parseDeposits } from '../../src/lib/ai/depositRates.ts';
import { parseComparison } from '../../src/lib/ai/depositComparison.ts';

const feeds = [
  ['VnExpress', 'https://vnexpress.net/rss/kinh-doanh.rss'],
  ['CafeF', 'https://cafef.vn/tai-chinh-ngan-hang.rss'],
  ['VnEconomy', 'https://vneconomy.vn/tai-chinh.rss'],
];
const rates = 'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx?b=1';
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const plain = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, key) => entities[key])
  .replace(/&#(\d{1,5});/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function articles(xml, source, match) {
  const items = [];
  for (const block of xml.split(/<item\b[^>]*>/i).slice(1, 101)) {
    const field = name => plain(block.match(new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>', 'i'))?.[1] ?? '');
    const title = field('title').slice(0, 210);
    const url = field('link');
    const time = Date.parse(field('pubDate'));
    const summary = source === 'Google News' ? '' : field('description').slice(0, 420);
    if (!title || !Number.isFinite(time) || !sourceUrl(url) || !match.test((title + ' ' + summary).toLowerCase())) continue;
    items.push({ title, time, url, source, summary });
  }
  return items.sort((a,b) => b.time - a.time).slice(0, 12);
}

export function exchange(xml, currency) {
  const date = xml.match(/<DateTime>(\d+)\/(\d+)\/(\d+) (\d+):(\d+):(\d+) (AM|PM)<\/DateTime>/);
  if (!date) throw new Error('Thiếu ngày niêm yết');
  const [,m,d,y,h,min,s,half] = date;
  const time = Date.UTC(+y, +m-1, +d, +h%12 + (half === 'PM' ? 12 : 0) - 7, +min, +s);
  const row = xml.match(/<Exrate [^>]+>/g)?.find(r => r.includes('CurrencyCode="' + currency + '"'));
  if (!row) return [];
  const value = name => {
    const raw = row.match(new RegExp(name + '="([\\d,.]+)"'))?.[1];
    return raw ? Number(raw.replaceAll(',', '')).toLocaleString('vi-VN') : '—';
  };
  return [{ title: currency + '/VND · mua tiền mặt ' + value('Buy') + ', mua chuyển khoản ' + value('Transfer') + ', bán ' + value('Sell'),
    summary: 'Tỷ giá tham khảo bằng VND cho một đơn vị ngoại tệ.', source: 'Vietcombank', time,
    url: 'https://www.vietcombank.com.vn/vi-VN/KHCN/Cong-cu-Tien-ich/Ty-gia' }];
}

let exchangeCache;
async function download(url) {
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(5500), headers: { Accept: 'application/rss+xml, application/xml, text/xml, */*' } });
  if (!response.ok) throw new Error(String(response.status));
  const xml = await response.text();
  if (!/<(?:rss|ExrateList)\b/i.test(xml)) throw new Error('Nguồn không hợp lệ');
  return xml;
}

async function load(url) {
  if (url !== rates) return download(url);
  if (!exchangeCache || Date.now() >= exchangeCache.expires) {
    const xml = await download(url);
    exchangeCache = { expires: Date.now() + 300000, xml };
  }
  return exchangeCache.xml;
}

export async function searchMarket(request) {
  const { searchParams } = new URL(request.url);
  const topic = searchParams.get('topic');
  if (topic === 'deposits') {
    const channel = searchParams.get('channel');
    if (channel !== 'online' && channel !== 'counter') return Response.json({ message: 'Kênh gửi không hợp lệ.' }, { status: 400 });
    const read = async (url, parse) => {
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(7500) });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return parse(await response.text(), channel);
    };
    const [a,b] = await Promise.allSettled([read(depositSource, parseDeposits), read(comparisonUrl(channel), parseComparison)]);
    if (a.status === 'rejected' && b.status === 'rejected') return Response.json({ message:
      '24HMoney: ' + a.reason.message + '. TyGia.TV: ' + b.reason.message }, { status: 502 });
    return Response.json({ primary: a.status === 'fulfilled' ? a.value : null, secondary: b.status === 'fulfilled' ? b.value : null },
      { headers: { 'Cache-Control': 'private, no-store' } });
  }
  if (!Object.hasOwn(marketTopics, topic)) return Response.json({ message: 'Chủ đề không hợp lệ.' }, { status: 400 });
  const [query, match] = marketTopics[topic];
  const sources = [...feeds, ['Google News', 'https://news.google.com/rss/search?q=' + encodeURIComponent(query + ' when:7d') + '&hl=vi&gl=VN&ceid=VN:vi']];
  const currency = searchParams.get('currency');
  if (topic === 'forex' && /^[A-Z]{3}$/.test(currency)) sources.push(['Vietcombank', rates]);
  const results = await Promise.allSettled(sources.map(async ([source, url]) => {
    const xml = await load(url);
    return url === rates ? exchange(xml, currency) : articles(xml, source, match);
  }));
  const unavailable = [];
  const items = new Map();
  results.forEach((r,i) => {
    if (r.status === 'rejected') {
      const reason = r.reason instanceof Error ? r.reason.message : '';
      const code = /^\d{3}$/.test(reason) ? 'HTTP ' + reason : reason === 'Nguồn không hợp lệ' ? 'không phải XML' : r.reason?.name;
      unavailable.push(sources[i][0] + ' (' + code + ')');
    }
    else for (const item of r.value) {
      const key = item.title.toLowerCase().replace(/ - [^-]+$/, '').trim();
      if (!items.has(key)) items.set(key, item);
    }
  });
  if (unavailable.length === sources.length) return Response.json({ message: 'Không kết nối được các nguồn tin thị trường. ' + unavailable.join(', ') }, { status: 502 });
  return Response.json({ checked: Date.now(), items: [...items.values()], unavailable }, { headers: { 'Cache-Control': 'private, no-store' } });
}
