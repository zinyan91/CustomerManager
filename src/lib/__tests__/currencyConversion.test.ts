import { describe, expect, it } from 'vitest';
import {
  CURRENCY_CODES,
  convertCurrency,
  convertToVnd,
  parseCurrencyHistory,
  parseCurrencyRates,
  quoteDateForPair,
  subtractDaysIso,
  summarizeHistory,
  tableAmountsFor,
  unitExchangeRate,
} from '../currencyConversion';

describe('quy đổi ngoại tệ theo tỷ giá tham chiếu', () => {
  const rates = parseCurrencyRates([
    { base: 'VND', quote: 'USD', rate: 1 / 25_000, date: '2026-12-04' },
    { base: 'VND', quote: 'EUR', rate: 1 / 27_000, date: '2026-12-04' },
    { base: 'VND', quote: 'JPY', rate: 1 / 160, date: '2026-12-04' },
    { base: 'VND', quote: 'NGN', rate: 0.05, date: '2026-12-05' },
  ], '2026-12-05');

  it('hỗ trợ đủ 35 đồng ngoại tệ phổ biến', () => {
    expect(CURRENCY_CODES).toHaveLength(35);
    expect(CURRENCY_CODES).toEqual(expect.arrayContaining(['USD', 'EUR', 'GBP', 'JPY', 'CNY', 'KRW', 'AUD', 'THB', 'SGD', 'CHF']));
  });

  it('đổi từng đồng sang VNĐ và quy đổi hai chiều / chéo', () => {
    expect(convertToVnd(100, 'USD', rates)).toBeCloseTo(2_500_000);
    expect(convertToVnd(100, 'EUR', rates)).toBeCloseTo(2_700_000);
    expect(convertToVnd(100, 'CAD', rates)).toBeNull();
    expect(convertCurrency(0, 'USD', 'VND', rates)).toBe(0);
    expect(convertCurrency(25_000, 'VND', 'USD', rates)).toBeCloseTo(1);
    expect(convertCurrency(1, 'USD', 'JPY', rates)).toBeCloseTo(25_000 / 160);
    expect(unitExchangeRate('USD', 'USD', rates)).toBe(1);
    expect(quoteDateForPair('USD', 'VND', rates)).toBe('2026-12-04');
    expect(quoteDateForPair('USD', 'NGN', rates)).toBe('2026-12-04');
    expect(tableAmountsFor('VND')[0]).toBe(10_000);
    expect(tableAmountsFor('USD')[0]).toBe(1);
  });

  it('giữ số 0 và loại số âm', () => {
    expect(convertToVnd(0, 'JPY', rates)).toBe(0);
    expect(convertToVnd(-10, 'USD', rates)).toBeNull();
    expect(convertCurrency(-5, 'USD', 'JPY', rates)).toBeNull();
  });

  it('giữ ngày công bố hợp lệ gần nhất và bỏ qua tỷ giá lỗi', () => {
    expect(rates.USD?.date).toBe('2026-12-04');
    expect(parseCurrencyRates([
      { base: 'VND', quote: 'USD', rate: 0, date: '2026-12-01' },
      { base: 'VND', quote: 'USD', rate: 0.00004, date: '2026-12-06' },
      { base: 'USD', quote: 'VND', rate: 25_000, date: '2026-12-04' },
    ], '2026-12-05')).toEqual({});
  });

  it('lọc, sắp xếp và tóm tắt lịch sử tỷ giá cho biểu đồ', () => {
    expect(subtractDaysIso('2026-12-07', 7)).toBe('2026-11-30');
    const history = parseCurrencyHistory([
      { base: 'USD', quote: 'VND', date: '2026-12-02', rate: 25_200 },
      { base: 'USD', quote: 'VND', date: '2026-12-01', rate: 25_000 },
      { base: 'USD', quote: 'EUR', date: '2026-12-01', rate: 0.9 },
      { base: 'USD', quote: 'VND', date: '2026-12-03', rate: 25_500 },
    ], 'USD', 'VND');
    expect(history).toEqual([
      { date: '2026-12-01', rate: 25_000 },
      { date: '2026-12-02', rate: 25_200 },
      { date: '2026-12-03', rate: 25_500 },
    ]);
    const summary = summarizeHistory(history);
    expect(summary).toMatchObject({ high: 25_500, low: 25_000, change: 500 });
    expect(summary?.changePercent).toBeCloseTo(2);
    expect(summarizeHistory([])).toBeNull();
  });
});
