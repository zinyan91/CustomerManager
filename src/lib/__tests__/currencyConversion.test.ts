import { describe, expect, it } from 'vitest';
import { convertToVnd, parseCurrencyRates } from '../currencyConversion';

describe('quy đổi ngoại tệ theo tỷ giá tham chiếu', () => {
  const rates = parseCurrencyRates([
    { base: 'VND', quote: 'USD', rate: 1 / 25_000, date: '2026-12-04' },
    { base: 'VND', quote: 'JPY', rate: 1 / 160, date: '2026-12-04' },
    { base: 'VND', quote: 'NGN', rate: 0.05, date: '2026-12-05' },
  ], '2026-12-05');

  it('đổi từng đồng sang VNĐ theo đúng tỷ giá', () => {
    expect(convertToVnd(100, 'USD', rates)).toBeCloseTo(2_500_000);
    expect(convertToVnd(100, 'JPY', rates)).toBeCloseTo(16_000);
    expect(convertToVnd(100, 'CAD', rates)).toBeNull();
  });

  it('giữ số 0 và loại số âm', () => {
    expect(convertToVnd(0, 'JPY', rates)).toBe(0);
    expect(convertToVnd(-10, 'USD', rates)).toBeNull();
  });

  it('giữ ngày công bố hợp lệ gần nhất và bỏ qua tỷ giá lỗi', () => {
    expect(rates.USD?.date).toBe('2026-12-04');
    expect(parseCurrencyRates([
      { base: 'VND', quote: 'USD', rate: 0, date: '2026-12-01' },
      { base: 'VND', quote: 'USD', rate: 0.00004, date: '2026-12-06' },
      { base: 'USD', quote: 'VND', rate: 25_000, date: '2026-12-04' },
    ], '2026-12-05')).toEqual({});
  });
});
