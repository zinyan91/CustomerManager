import type { KqkdSheet } from '../../types/businessResult';
import { resultOverview } from '../businessResult/resultOverview';
import type { StudioFormat } from './studio';

const indicators = { 'dư nợ': 'duNo', 'huy động': 'huyDong', casa: 'casa' } as const;
type Request = { date: string; ids: string[] };

export function kqkdRequest(question: string): Request | null {
  const text = question.toLowerCase().normalize('NFC');
  if (!/kqkd|kết quả kinh doanh|báo cáo/.test(text)) return null;
  const ids = new Set<string>();
  let date = '';
  const rest = text.replace(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d\d)\b/, (_, d, m, y) => {
    date = [y, m.padStart(2, '0'), d.padStart(2, '0')].join('-');
    return ' ';
  }).replace(/dư nợ|huy động|casa/g, name => {
    ids.add(indicators[name as keyof typeof indicators]);
    return ' ';
  }).replace(/tra cứu|kqkd|kết quả kinh doanh|báo cáo|chi tiết|mới nhất|cuối kỳ|của phòng|toàn phòng|đơn vị|ngày chốt|ngày|ghi rõ|thực hiện|kế hoạch|tỷ lệ hoàn thành|còn thiếu|theo tỷ đồng|giữ 3 chữ số thập phân cho số tiền|không nêu khách hàng|lập bảng|lập|cho tôi|và/gu, ' ');
  if (!ids.size || /[^\s.,:;!?]/u.test(rest)) return null;
  return { date, ids: [...ids] };
}

const amount = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const money = (v: number | null) => v === null ? '—' : amount.format(v);
const displayDate = (date: string) => date.split('-').reverse().join('/');

export function renderKqkd(sheet: KqkdSheet, request: Request, format: StudioFormat) {
  const result = resultOverview(sheet, request.date);
  if (!result.date || (request.date && request.date !== result.date)) {
    return request.date ? 'Chưa có KQKD ngày ' + displayDate(request.date) + '.' : 'Chưa có ngày chốt KQKD.';
  }
  const title = '**KQKD của phòng ngày ' + displayDate(result.date) + '**';
  const rows = request.ids.map(id => result.metrics.find(m => m.id === id));
  const lines = [title, 'Nguồn: Trung tâm báo cáo · Đơn vị: tỷ đồng'];
  if (format !== 'summary') lines.push('', '| Chỉ tiêu | Thực hiện | Kế hoạch năm | Hoàn thành | Còn thiếu | Vượt |', '| --- | ---: | ---: | ---: | ---: | ---: |');
  for (const row of rows) {
    if (!row || row.unit.toLowerCase() !== 'tỷ đồng') return 'Chưa đủ số liệu theo đơn vị tỷ đồng cho các chỉ tiêu được yêu cầu.';
    const { label, actual, plan } = row;
    const gap = actual === null || plan === null ? null : plan - actual;
    const rate = actual === null || !plan ? '—' : (actual / plan).toLocaleString('vi-VN', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    lines.push(format === 'summary'
      ? '- ' + label + ' đạt ' + money(actual) + ' trên ' + money(plan) + ' (' + rate + ')' + (gap === null ? '' : (gap < 0 ? ', vượt ' : ', còn thiếu ') + money(Math.abs(gap)))
      : '| ' + [label, money(actual), money(plan), rate, money(gap === null ? null : Math.max(0, gap)), money(gap === null ? null : Math.max(0, -gap))].join(' | ') + ' |');
  }
  if (format === 'detail') {
    lines.push('', '**Biến động so với kỳ trước**', '', '| Chỉ tiêu | Hôm trước | Tuần trước | Tháng trước |', '| --- | ---: | ---: | ---: |');
    for (const row of rows) {
      if (row) lines.push('| ' + [row.label, money(row.dayDelta), money(row.weekDelta), money(row.monthDelta)].join(' | ') + ' |');
    }
  }
  return lines.join('\n');
}
