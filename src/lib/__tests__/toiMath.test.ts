import { describe, it, expect } from 'vitest';
import {
  computeToiLoanMonth, computeToiLoanSummary, defaultToiLoanInputs,
  type ToiLoanMonthInput,
} from '../toiMath';
import { formatDecimalMoneyInput, parseMoneyDecimalInput } from '../utils';

describe('TOI Loan VND Math Calculations', () => {
  it('tính margin và thu nhập tín dụng tháng T1 chính xác', () => {
    const input: ToiLoanMonthInput = {
      month: 1,
      days: 31,
      shortTermBal: 1250, // 1,250 triệu VNĐ
      shortTermRate: 9.0, // 9%
      shortTermFtp: 8.0,  // 8% => Margin = 1.0%
      longTermBal: 0,
      longTermRate: 10.0,
      longTermFtp: 8.5,
    };

    const res = computeToiLoanMonth(input);

    expect(res.shortTermMargin).toBe(1.0); // 9.0 - 8.0 = 1.0%
    // 1250 * (1.0 / 100) * 31 / 360 = 12.5 * 31 / 360 = 1.076388888...
    expect(res.shortTermIncome).toBeCloseTo(1.076388888, 5);
    expect(res.totalIncome).toBeCloseTo(1.076388888, 5);
    expect(res.totalBal).toBe(1250);
  });

  it('tính tổng TOI cho vay cả năm 12 tháng chính xác', () => {
    const inputs = defaultToiLoanInputs();
    const summary = computeToiLoanSummary(inputs);

    expect(summary.monthlyResults.length).toBe(12);
    expect(summary.avgBalanceAnnual).toBe(1250);

    // 1250 triệu * 1% margin * 365 ngày / 360 ngày = 12.67361111 triệu đồng
    expect(summary.totalIncomeAnnual).toBeCloseTo(12.67361111, 4);

    // TOI / DNBQ = 12.67361111 / 1250 = 0.010138888 (1.01388%)
    expect(summary.toiOverAvgBalance).toBeCloseTo(0.010138888, 5);
  });

  it('giữ nguyên dư nợ thập phân Triệu VNĐ (1250.5 và 12.55) qua hiển thị/nhập liệu, không phóng đại 10x–100x (H13)', () => {
    const shortFormatted = formatDecimalMoneyInput(1250.5);
    const longFormatted = formatDecimalMoneyInput(12.55);
    expect(shortFormatted).toBe('1.250,5');
    expect(longFormatted).toBe('12,55');

    const shortParsed = parseMoneyDecimalInput(shortFormatted);
    const longParsed = parseMoneyDecimalInput(longFormatted);
    expect(shortParsed).toBe(1250.5);
    expect(longParsed).toBe(12.55);

    const monthRes = computeToiLoanMonth({
      month: 1,
      days: 30,
      shortTermBal: shortParsed,
      shortTermRate: 9.0,
      shortTermFtp: 8.0,
      longTermBal: longParsed,
      longTermRate: 10.5,
      longTermFtp: 8.5,
    });

    expect(monthRes.totalBal).toBeCloseTo(1263.05, 6);
    expect(monthRes.shortTermIncome).toBeCloseTo((1250.5 * 0.01 * 30) / 360, 6);
    expect(monthRes.longTermIncome).toBeCloseTo((12.55 * 0.02 * 30) / 360, 6);
  });
});
