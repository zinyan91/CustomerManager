import { comparisonUrl, renderDeposits, type Channel, type DepositRequest, type DepositSheet } from './depositRates.ts';

const aliases: Record<string, string> = {
  AGR: 'Agribank', BAB: 'Bắc Á Bank', KLB: 'Kiên Long Bank', PVC: 'PVCombank', SSB: 'SeABank', VBB: 'VietBank',
  BVB: 'Bảo Việt Bank', GPB: 'GPBANK', LPB: 'LPBank', OJB: 'MBV', NAB: 'Nam Á Bank',
  PGB: 'PGBank', PBK: 'PublicBank', STB: 'Sacombank', SGB: 'Saigonbank', Shinhan: 'Shinhan Bank',
  TPB: 'TPBank', TCB: 'Techcombank', VPB: 'VPBank', VCB: 'Vietcombank', MBB: 'MBBank',
  ABB: 'An Bình Bank', EIB: 'Eximbank', BID: 'BIDV', CTG: 'VietinBank', HDB: 'HDBank',
};
const clean = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

export function parseComparison(html: string, channel: Channel): DepositSheet {
  const table = html.match(/<table[^>]*id="tg-board"[^>]*>([\s\S]+?)<\/table>/)?.[1];
  const stamp = html.match(/Cập nhật lúc (\d\d\/\d\d\/\d{4} \d\d:\d\d)/)?.[1];
  const caption = table?.match(/<caption[^>]*>(.*?)<\/caption>/)?.[1] ?? '';
  const invalid = 'Không đọc được biểu lãi suất TyGia.TV.';
  if (!table || !stamp || !/VND.*cá nhân/i.test(caption) || !caption.includes(channel === 'online' ? 'trực tuyến' : 'tại quầy')) throw new Error(invalid);
  const [head, ...body] = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(m => m[1]);
  const labels = [...head.matchAll(/<th\b[^>]*>(.*?)<\/th>/g)].slice(1).map(m => clean(m[1]));
  const columns = labels.map(l => Number(l.match(/^(\d+) tháng$/)?.[1]));
  const terms = columns.filter(Boolean);
  if (!terms.includes(12) || !terms.includes(6) || !body.length) throw new Error(invalid);
  const rows = body.map(row => {
    const code = row.match(/class="tg-name__code"[^>]*>([^<]+)/)?.[1];
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)];
    if (!code || !/^[\p{L}0-9 .-]+$/u.test(code) || cells.length !== columns.length) throw new Error(invalid);
    const rates: Record<number, number | null> = {};
    columns.forEach((term, i) => {
      if (!term) return;
      const text = clean(cells[i][1]).replace(/,\s*tốt nhất$/, '');
      if (!/^(-|\d{1,2}(,\d{1,3})?)$/.test(text)) throw new Error(invalid);
      rates[term] = text === '-' ? null : Number(text.replace(',', '.'));
    });
    return { bank: Object.hasOwn(aliases, code) ? aliases[code] : code, rates };
  });
  return { stamp, rows, terms };
}

export type DepositSources = { primary: DepositSheet | null; secondary: DepositSheet | null };

export function compareDeposits({ primary, secondary }: DepositSources, request: DepositRequest) {
  const url = comparisonUrl(request.channel);
  if (!primary && !secondary) throw new Error('Chưa lấy được bảng lãi suất từ hai nguồn.');
  if (!primary && secondary) return renderDeposits(secondary, request, url, 'TyGia.TV') + '\nKhông truy cập được 24HMoney.';
  if (!primary) throw new Error('Thiếu bảng lãi suất.');
  const report = renderDeposits(primary, request);
  if (!secondary) return report + '\nKhông truy cập được TyGia.TV để đối chiếu.';
  const term = request.sort;
  if (!primary.terms.includes(term) && secondary.terms.includes(term)) return renderDeposits(secondary, request, url, 'TyGia.TV');
  const ref = '[2] [TyGia.TV · ' + secondary.stamp + '](' + url + ')';
  const lookup = new Map(secondary.rows.map(r => [r.bank.toLowerCase(), r.rates[term]]));
  const common = primary.rows.filter(r => r.rates[term] != null && lookup.get(r.bank.toLowerCase()) != null);
  if (!common.length) return report + '\n' + ref + '\nKhông có mức cùng kỳ hạn để đối chiếu.';
  const different = common.filter(r => lookup.get(r.bank.toLowerCase()) !== r.rates[term]);
  const fmt = (n: number) => n.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  const examples = different.sort((a,b) => Number(b.rates[term]) - Number(a.rates[term])).slice(0,3);
  return [report, '', ref, 'Kỳ hạn ' + term + ' tháng có ' + different.length + '/' + common.length + ' ngân hàng có mức khác nhau giữa hai nguồn. Bảng xếp theo 24HMoney [1].',
    ...examples.map(r => '- ' + r.bank + ' ' + fmt(Number(r.rates[term])) + '% [1] và ' + fmt(Number(lookup.get(r.bank.toLowerCase()))) + '% [2].'),
    ...(different.length ? ['Cần kiểm tra biểu chính thức của ngân hàng trước khi áp dụng.'] : [])].join('\n');
}
