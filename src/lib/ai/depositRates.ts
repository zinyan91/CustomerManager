export const depositSource = 'https://24hmoney.vn/lai-suat-gui-ngan-hang';
export type Channel = 'online' | 'counter';
export type DepositRequest = { channel: Channel; sort: number; terms: number[]; ascending: boolean };
export const comparisonUrl = (channel: Channel) => 'https://tygia.tv/lai-suat?loai=' + channel;
const invalid = 'Không đọc được biểu lãi suất tiền gửi của 24HMoney.';

export function depositRequest(question: string): DepositRequest | null {
  const q = question.normalize('NFC').toLowerCase();
  if (/nội bộ|văn bản|thông báo số|cho vay|liên ngân hàng|doanh nghiệp|ngoại tệ|usd|không (?:tra|tìm|dùng internet)|hồ sơ/.test(q)) return null;
  if (!/lãi suất|lãi tiền gửi/.test(q) || !/tiền gửi|gửi tiền|tiết kiệm|huy động|các ngân hàng/.test(q)) return null;
  if (!/danh sách|bảng|xếp|sắp|liệt kê|so sánh|cao (?:đến|xuống|nhất)|thấp (?:đến|lên|nhất)|giảm dần|tăng dần/.test(q)) return null;
  const terms = [...new Set([...q.matchAll(/\b(\d{1,2})\s*(?=tháng|th\b|và\s+\d+\s*tháng)/g)].map(m => Number(m[1])))];
  const order = q.match(/theo (?:kỳ hạn )?(\d{1,2})\s*tháng/);
  const sort = order ? Number(order[1]) : terms.includes(12) ? 12 : terms.at(-1) ?? 12;
  return { channel: /tại quầy|ở quầy|gửi quầy/.test(q) ? 'counter' : 'online',
    sort, terms: terms.length ? terms : [6, 12], ascending: /tăng dần|thấp(?: nhất)? (?:đến|lên|tới)|thấp nhất(?!.*cao)/.test(q) && !/cao(?: nhất)? (?:đến|xuống|tới)/.test(q) };
}

const plain = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export function parseDeposits(html: string, channel: Channel) {
  const marker = channel === 'online' ? /trực tuyến|online/i : /tại quầy/i;
  for (const section of html.split(/<h2\b[^>]*>/i).slice(1)) {
    const heading = plain(section.split('</h2>')[0]);
    if (!/tiền gửi VND.*cá nhân/i.test(heading) || !marker.test(heading)) continue;
    const stamp = plain(section.split('<table')[0]).match(/Cập nhật lúc:\s*(\d\d:\d\d:\d\d \d\d\/\d\d\/\d{4})/)?.[1];
    const table = section.match(/<table\b[^>]*>([\s\S]*?)<\/table>/i)?.[1];
    if (!stamp || !table) throw new Error(invalid);
    const [columns, ...body] = Array.from(table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi),
      r => Array.from(r[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi), c => plain(c[1])));
    if (columns?.[0] !== 'Ngân hàng' || !body.length) throw new Error(invalid);
    const terms = columns.slice(1).map(c => Number(c.match(/^(\d+) tháng$/)?.[1]));
    if (terms.some(t => !t) || new Set(terms).size !== terms.length) throw new Error(invalid);
    const rows = body.map(([bank, ...values]) => {
      if (!/^[\p{L}\p{M}\d &().-]{1,80}$/u.test(bank) || values.length !== terms.length) throw new Error(invalid);
      const rates: Record<number, number | null> = {};
      values.forEach((v,i) => {
        if (!/^(?:[-—–]|\d{1,2}(?:[.,]\d{1,3})?)$/.test(v)) throw new Error(invalid);
        rates[terms[i]] = /^\d/.test(v) ? Number(v.replace(',', '.')) : null;
      });
      return { bank, rates };
    });
    if (new Set(rows.map(row => row.bank)).size !== rows.length) throw new Error(invalid);
    return { stamp, rows, terms };
  }
  throw new Error(invalid);
}

export type DepositSheet = ReturnType<typeof parseDeposits>;

export function renderDeposits(sheet: DepositSheet, request: DepositRequest, url = depositSource, sourceName = '24HMoney') {
  const { sort, terms, ascending, channel } = request;
  const source = '[1] [' + sourceName + ' · Cập nhật lúc ' + sheet.stamp + '](' + url + ')';
  if ([sort, ...terms].some(t => !sheet.terms.includes(t))) {
    return 'Biểu lãi suất chỉ có các kỳ hạn ' + sheet.terms.join(', ') + ' tháng.\n' + source;
  }
  const rows = [...sheet.rows].sort((a, b) => {
    const x = a.rates[sort], y = b.rates[sort];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return ascending ? x - y : y - x;
  });
  const fmt = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  const line = (cells: string[]) => '| ' + cells.join(' | ') + ' |';
  return [
    '**Lãi suất tiền gửi VND ' + (channel === 'online' ? 'online' : 'tại quầy') + ' · ' + rows.length + ' ngân hàng**',
    'Khách hàng cá nhân · %/năm · ' + (ascending ? 'Tăng' : 'Giảm') + ' dần theo kỳ hạn ' + sort + ' tháng',
    source, '',
    line(['STT', 'Ngân hàng', ...terms.map(t => t + ' tháng')]),
    line(['---:', '---', ...terms.map(() => '---:')]),
    ...rows.map((r, i) => line([String(i + 1), r.bank, ...terms.map(t => r.rates[t] === null ? '—' : fmt.format(r.rates[t]))])),
    '', 'Lãi suất tham khảo, có thể thay đổi theo số tiền gửi và điều kiện từng ngân hàng.',
  ].join('\n');
}
