import { expect, it } from 'vitest';
import { marketReport, marketTopic, sourceUrl } from '../marketSearch';

it('phân biệt dữ liệu thị trường và thông tin riêng', () => {
  expect(marketTopic('Tra Internet tỷ giá USD hôm nay')).toBe('forex');
  expect(marketTopic('Tin mới nhất về lãi suất')).toBe('rates');
  expect(marketTopic('Lãi suất nội bộ hôm nay')).toBeUndefined();
  expect(marketTopic('Không tra internet, giải thích giá vàng hôm nay')).toBeUndefined();
  expect(marketTopic('KQKD huy động vốn mới nhất')).toBeUndefined();
});
it('bỏ tin cũ, tin tương lai, chỉ đưa trích đoạn có số nguồn vào mô hình', () => {
  const checked = Date.now();
  const item = { source: 'VnExpress', title: 'Giá vàng', url: 'https://vnexpress.net/abc', time: checked, summary: 'tin' };
  const result = marketReport({ checked, unavailable: [], items: [item, { ...item, time: checked - 8*86400000 }, { ...item, time: checked + 600000 }] }, 'giá vàng');
  expect(result.text).toContain('[1]');
  expect(result.text).not.toContain('[2]');
  expect(result.evidence).not.toContain('https');
  expect(sourceUrl('javascript:alert(1)')).toBe(false);
});
