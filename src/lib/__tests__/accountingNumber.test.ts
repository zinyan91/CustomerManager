import { describe, it, expect } from 'vitest';
import {
  formatAccountingDisplay,
  formatAccountingInteger,
  parseAccountingInteger,
  sanitizeAccountingInput,
} from '../accountingNumber';
import { createEmptyB01a, createEmptyB01b, createEmptyB02 } from '../corporateFinancialDefaults';
import { computeB01a, computeB01b, computeB02 } from '../corporateFinancialFormulas';
import { updateStatementItem } from '../updateStatementItem';

describe('parseAccountingInteger (H12)', () => {
  it('đọc đúng số âm cho các chỉ tiêu ghi âm TT133 (hao mòn lũy kế 222, dự phòng, lỗ lũy kế 417)', () => {
    expect(parseAccountingInteger('-1.200.000.000')).toBe(-1_200_000_000);
    expect(parseAccountingInteger('-50.000.000')).toBe(-50_000_000);
    expect(parseAccountingInteger('-123456')).toBe(-123_456);
    expect(parseAccountingInteger('−50.000')).toBe(-50_000);
    expect(parseAccountingInteger('–75.000')).toBe(-75_000);
    expect(parseAccountingInteger('(50.000.000)')).toBe(-50_000_000);
    expect(parseAccountingInteger('(-50.000.000)')).toBe(-50_000_000);
  });

  it('xử lý đúng chuỗi Backspace trên số đã định dạng dấu chấm hàng nghìn (1.000 -> 1.00 = 100, không phải 1)', () => {
    expect(parseAccountingInteger('1.000')).toBe(1000);
    expect(parseAccountingInteger('1.00')).toBe(100);
    expect(parseAccountingInteger('1.0')).toBe(10);
    expect(parseAccountingInteger('1.')).toBe(1);

    expect(parseAccountingInteger('10.000')).toBe(10_000);
    expect(parseAccountingInteger('10.00')).toBe(1000);
    expect(parseAccountingInteger('1.200.000')).toBe(1_200_000);
    expect(parseAccountingInteger('1.200.00')).toBe(120_000);

    expect(parseAccountingInteger('-1.000')).toBe(-1000);
    expect(parseAccountingInteger('-1.00')).toBe(-100);
    expect(parseAccountingInteger('-1.200.00')).toBe(-120_000);
  });

  it('xử lý chuỗi ngăn cách phẩy, khoảng trắng và số dán từ Excel có phần thập phân', () => {
    expect(parseAccountingInteger('1,000,000')).toBe(1_000_000);
    expect(parseAccountingInteger('1,00')).toBe(100);
    expect(parseAccountingInteger('1 234 567')).toBe(1_234_567);
    expect(parseAccountingInteger('1.234.567,89')).toBe(1_234_568);
    expect(parseAccountingInteger('1,234,567.89')).toBe(1_234_568);
    expect(parseAccountingInteger('-1.234.567,40')).toBe(-1_234_567);
  });

  it('xử lý trạng thái đang gõ dấu trừ, rỗng và không trả về -0', () => {
    expect(parseAccountingInteger('-')).toBe(0);
    expect(Object.is(parseAccountingInteger('-'), -0)).toBe(false);
    expect(parseAccountingInteger('-0')).toBe(0);
    expect(Object.is(parseAccountingInteger('-0'), -0)).toBe(false);
    expect(parseAccountingInteger('')).toBe(0);
    expect(parseAccountingInteger(null)).toBe(0);
    expect(parseAccountingInteger(undefined)).toBe(0);
    expect(parseAccountingInteger('abc')).toBe(0);
    expect(parseAccountingInteger(-0)).toBe(0);
    expect(Object.is(parseAccountingInteger(-0), -0)).toBe(false);
  });
});

describe('sanitizeAccountingInput (H12)', () => {
  it('cho phép giữ dấu trừ ở đầu khi người dùng mới gõ "-" hoặc đang gõ số âm', () => {
    expect(sanitizeAccountingInput('-')).toBe('-');
    expect(sanitizeAccountingInput('−')).toBe('-');
    expect(sanitizeAccountingInput('-1.200.00')).toBe('-1.200.00');
    expect(sanitizeAccountingInput('--500')).toBe('-500');
    expect(sanitizeAccountingInput('500-')).toBe('500');
    expect(sanitizeAccountingInput('-12a3b')).toBe('-123');
    expect(sanitizeAccountingInput('(50.000)')).toBe('(50.000)');
  });
});

describe('formatAccountingInteger & formatAccountingDisplay (H12)', () => {
  it('định dạng số nguyên kế toán VN cho cả số dương và số âm', () => {
    expect(formatAccountingInteger(1_250_000_000)).toBe('1.250.000.000');
    expect(formatAccountingInteger(-1_200_000_000)).toBe('-1.200.000.000');
    expect(formatAccountingInteger(0)).toBe('');
    expect(formatAccountingInteger(null)).toBe('');

    expect(formatAccountingDisplay(-50_000_000)).toBe('-50.000.000');
    expect(formatAccountingDisplay(0)).toBe('-');
    expect(formatAccountingDisplay(undefined)).toBe('-');
  });
});

describe('tích hợp nhập số âm TT133 vào B01a, B01b và B02 (H12)', () => {
  it('B01a: hao mòn lũy kế (222) và lỗ lũy kế (417) âm được cộng trừ đúng vào tổng tài sản & vốn CSH', () => {
    let b01a = createEmptyB01a(2026);
    b01a = { ...b01a, items: updateStatementItem(b01a.items, 'b01a_221', 'currentPeriod', parseAccountingInteger('4.500.000.000')) };
    b01a = { ...b01a, items: updateStatementItem(b01a.items, 'b01a_222', 'currentPeriod', parseAccountingInteger('-1.200.000.000')) };
    b01a = { ...b01a, items: updateStatementItem(b01a.items, 'b01a_411', 'currentPeriod', parseAccountingInteger('4.000.000.000')) };
    b01a = { ...b01a, items: updateStatementItem(b01a.items, 'b01a_417', 'currentPeriod', parseAccountingInteger('-700.000.000')) };

    const computed = computeB01a(b01a);
    const val = (code: string) => computed.items.find(i => i.code === code)?.currentPeriod;

    expect(val('220')).toBe(3_300_000_000);
    expect(val('270')).toBe(3_300_000_000);
    expect(val('400')).toBe(3_300_000_000);
    expect(val('440')).toBe(3_300_000_000);
  });

  it('B01b: hao mòn lũy kế (152) âm làm giảm giá trị còn lại TSCĐ (150) và tổng tài sản (200)', () => {
    let b01b = createEmptyB01b(2026);
    b01b = { ...b01b, items: updateStatementItem(b01b.items, 'b01b_151', 'currentPeriod', parseAccountingInteger('2.000.000.000')) };
    b01b = { ...b01b, items: updateStatementItem(b01b.items, 'b01b_152', 'currentPeriod', parseAccountingInteger('-500.000.000')) };

    const computed = computeB01b(b01b);
    const val = (code: string) => computed.items.find(i => i.code === code)?.currentPeriod;

    expect(val('150')).toBe(1_500_000_000);
    expect(val('200')).toBe(1_500_000_000);
  });

  it('B02: Backspace trên doanh thu đã định dạng giữ đúng bậc số liệu và tính đúng LNST', () => {
    let b02 = createEmptyB02(2026);
    b02 = { ...b02, items: updateStatementItem(b02.items, 'b02_01', 'currentPeriod', parseAccountingInteger('1.00')) };
    const computed = computeB02(b02);
    expect(computed.items.find(i => i.code === '10')?.currentPeriod).toBe(100);
    expect(computed.items.find(i => i.code === '60')?.currentPeriod).toBe(100);
  });
});
