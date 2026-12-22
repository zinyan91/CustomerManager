import { expect, it } from 'vitest';
import { depositRequest, parseDeposits, renderDeposits } from '../depositRates';
import { compareDeposits, parseComparison } from '../depositComparison';

const header = '<tr><th>Ngân hàng</th><th>12 tháng</th><th>06 tháng</th></tr>';
const table = (channel: string, body: string) => '<h2>Lãi suất tiền gửi VND dành cho khách hàng cá nhân gửi ' + channel + '</h2>Cập nhật lúc: 19:00:04 22/12/2026 <table>' + header + body + '</table>';
const html = table('tại Quầy', '<tr><td>C</td><td>5</td><td>6</td></tr>') + table('Trực tuyến (Online)', '<tr><td>A</td><td>6,2</td><td>0</td></tr><tr><td>B</td><td>7.1</td><td>-</td></tr>');
const q = 'lập danh sách lãi suất tiền gửi tại có ngân hàng sắp theo thứ tự cao đến thấp';

it('nhận câu hỏi gốc, tránh lãi vay và văn bản nội bộ', () => {
  expect(depositRequest(q)).toMatchObject({ channel: 'online', sort: 12 });
  expect(depositRequest('lập bảng lãi suất cho vay các ngân hàng')).toBeNull();
  expect(depositRequest('danh sách lãi suất tiền gửi nội bộ')).toBeNull();
});
it('đọc theo tiêu đề cột, giữ số 0 và ô thiếu, tách kênh', () => {
  const data = parseDeposits(html, 'online');
  const report = renderDeposits(data, depositRequest(q)!);
  expect(report).toContain('| 1 | B | — | 7,10 |');
  expect(report).toContain('| 2 | A | 0,00 | 6,20 |');
  expect(report).toContain('19:00:04 22/12/2026');
  expect(parseDeposits(html, 'counter').rows.map(r => r.bank)).toEqual(['C']);
  expect(renderDeposits(data, depositRequest('xếp hạng lãi suất tiết kiệm 6 tháng')!)).toContain('| 1 | A |');
});
it('từ chối bảng hỏng thay vì tự điền', () => {
  expect(() => parseDeposits(html.replace('7.1', 'sai'), 'online')).toThrow();
  expect(() => parseDeposits('không có dữ liệu', 'online')).toThrow();
});

it('đối chiếu cùng ngân hàng, không thay lãi suất gốc bằng mức cao hơn', () => {
  const secondary = parseComparison('<table id="tg-board"><caption>VND cá nhân trực tuyến</caption>' + header +
    '<tr><th><a class="tg-name__code">SGB</a></th><td>8,00<span>, tốt nhất</span></td><td>6,10</td></tr></table>Cập nhật lúc 22/12/2026 18:00', 'online');
  const primary = parseDeposits(html.replace('>A<', '>Saigonbank<'), 'online');
  const text = compareDeposits({ primary, secondary }, depositRequest(q)!);
  expect(text).toContain('Saigonbank 6,20% [1] và 8,00% [2]');
  expect(text).toContain('| 1 | B |');
  expect(compareDeposits({ primary: null, secondary }, depositRequest(q)!)).toContain('TyGia.TV');
});
