import { marketReport, marketTopics, type MarketTopic } from '../marketSearch';
import { compareDeposits } from '../depositComparison';

export const publicMarketDeclaration = {
  name: 'traCuuThiTruong',
  description: 'Tìm thông tin thị trường công khai từ nhiều nguồn, cả câu hỏi tiếp nối. Chọn deposits cho so sánh tiết kiệm, gửi tiền giữa các ngân hàng, rates cho tin lãi suất. Có thể gọi nhiều chủ đề để đối chiếu. Không dùng cho dữ liệu nội bộ.',
  parameters: { type: 'OBJECT', required: ['topic'], properties: {
    topic: { type: 'STRING', enum: ['deposits', ...Object.keys(marketTopics)] },
    channel: { type: 'STRING', enum: ['counter', 'online'] },
    months: { type: 'ARRAY', items: { type: 'INTEGER' }, description: 'Các kỳ hạn tháng cần so sánh' },
    sort: { type: 'INTEGER', description: 'Kỳ hạn xếp hạng' },
    ascending: { type: 'BOOLEAN' },
  } },
};

export async function searchPublicMarket(args: Record<string, unknown>, question: string) {
  const { fetchDeposits, fetchMarket } = await import('../../api/marketSearchApi');
  const topic = String(args.topic);
  if (topic === 'deposits') {
    const channel = args.channel === 'counter' ? 'counter' : 'online';
    const requested = Array.isArray(args.months) ? args.months.map(Number).filter(Number.isInteger) : [];
    const terms = [...new Set(requested.length ? requested.slice(0,8) : [6,12])];
    const sort = Number(args.sort) || terms.at(-1)!;
    if (!terms.includes(sort)) terms.push(sort);
    const sources = await fetchDeposits(channel);
    const report = compareDeposits(sources, { channel, terms, sort, ascending: args.ascending === true });
    if (!sources.primary || !sources.secondary || !sources.primary.terms.includes(sort)) return report;
    const reference = sources.secondary.rows.map(({ bank, rates }) =>
      [bank, ...terms.map(month => rates[month] ?? null)]);
    return { report, tyGiaTV: { columns: ['Ngân hàng', ...terms.map(month => month + ' tháng (%/năm)')], rows: reference } };
  }
  if (!Object.hasOwn(marketTopics, topic)) throw new Error('Chủ đề chưa được hỗ trợ.');
  const result = marketReport(await fetchMarket(topic as MarketTopic, question), question);
  return { sources: result.text, excerpts: result.evidence };
}
