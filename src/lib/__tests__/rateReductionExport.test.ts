import { describe, it, expect } from 'vitest';
import {
  buildRateReductionSchedule,
  calcRateReductionForLoan,
  summarizeRateReduction,
} from '../rateReduction';
import {
  buildRateReductionQuickSheet,
  buildRateReductionTdhSheet,
} from '../rateReductionExport';
import { buildStyleSheet, buildXlsx } from '../xlsxWriter';

describe('buildRateReductionTdhSheet (H10)', () => {
  it('xuất các cột lãi suất ở dạng tỷ lệ thập phân khớp với numFmt 0.00%, không chia 100 hai lần', () => {
    const rows = buildRateReductionSchedule({
      loanAmount: 2_000_000_000,
      tenorMonths: 36,
      firstPaymentDate: '2026-01-31',
      preferentialRateAnnual: 0.09,
      preferentialMonths: 12,
      postPreferentialRateAnnual: 0.126,
      reductionStartMonth: 13,
      reductionMonths: 3,
      proposedRateAnnual: 0.099,
      minRateAnnual: 0.0982,
      maxReductionAnnual: 0.03,
    });
    const summary = summarizeRateReduction(rows);

    const sheet = buildRateReductionTdhSheet({
      loanAmount: 2_000_000_000,
      tenorMonths: 36,
      prefRateAnnual: 0.09,
      prefMonths: 12,
      postPrefRateAnnual: 0.126,
      startMonth: 13,
      numMonthsReduce: 3,
      rows,
      summary,
    });

    const firstDataRow = sheet.rows[4];
    expect(firstDataRow[5].value).toBeCloseTo(0.09, 10);
    expect(firstDataRow[5].numeric).toBe(true);
    expect(firstDataRow[5].style?.numFmt).toBe('0.00%');
    expect(firstDataRow[6].value).toBeCloseTo(0.09, 10);
    expect(firstDataRow[6].style?.numFmt).toBe('0.00%');
    expect(firstDataRow[7].value).toBe(0);
    expect(firstDataRow[7].style?.numFmt).toBe('0.00%');

    const reducedDataRow = sheet.rows[4 + 12];
    expect(reducedDataRow[5].value).toBeCloseTo(0.126, 10);
    expect(reducedDataRow[5].style?.numFmt).toBe('0.00%');
    expect(reducedDataRow[6].value).toBeCloseTo(0.099, 10);
    expect(reducedDataRow[6].style?.numFmt).toBe('0.00%');
    expect(reducedDataRow[7].value).toBeCloseTo(0.027, 10);
    expect(reducedDataRow[7].style?.numFmt).toBe('0.00%');

    const styles = buildStyleSheet(sheet.rows);
    expect(styles.xml).toContain('formatCode="0.00%"');
    expect(styles.xml).not.toContain('0.00&quot;%&quot;');

    const bytes = buildXlsx(sheet);
    expect(bytes.length).toBeGreaterThan(0);
  });
});

describe('buildRateReductionQuickSheet (H10)', () => {
  it('xuất đúng định dạng 0.00% và giá trị thập phân cho toàn bộ cột lãi suất, COF và margin', () => {
    const result = calcRateReductionForLoan({
      balance: 1_500_000_000,
      standardRateAnnual: 0.1025,
      proposedRateAnnual: 0.0825,
      days: 61,
      cofAnnual: 0.053,
    });

    const sheet = buildRateReductionQuickSheet({
      items: [
        {
          name: 'Hạn mức vốn lưu động',
          account: 'TK01',
          tenorLabel: '5 tháng',
          balance: 1_500_000_000,
          riskCoefficientStr: '0.75',
          standardRateAnnual: 0.1025,
          proposedRateAnnual: 0.0825,
          applyLabel: '2 tháng',
          daysStr: '61',
          cofAnnual: 0.053,
          result,
        },
      ],
      totalBalance: 1_500_000_000,
      totalReduced: result.interestReduced,
    });

    const dataRow = sheet.rows[4];
    expect(dataRow[6].value).toBeCloseTo(0.1025, 10);
    expect(dataRow[6].numeric).toBe(true);
    expect(dataRow[6].style?.numFmt).toBe('0.00%');

    expect(dataRow[7].value).toBeCloseTo(0.0825, 10);
    expect(dataRow[7].numeric).toBe(true);
    expect(dataRow[7].style?.numFmt).toBe('0.00%');

    expect(dataRow[8].value).toBeCloseTo(0.02, 10);
    expect(dataRow[8].numeric).toBe(true);
    expect(dataRow[8].style?.numFmt).toBe('0.00%');

    expect(dataRow[12].value).toBeCloseTo(0.053, 10);
    expect(dataRow[12].numeric).toBe(true);
    expect(dataRow[12].style?.numFmt).toBe('0.00%');

    expect(dataRow[13].value).toBeCloseTo(0.0495, 10);
    expect(dataRow[13].numeric).toBe(true);
    expect(dataRow[13].style?.numFmt).toBe('0.00%');

    expect(dataRow[14].value).toBeCloseTo(0.0295, 10);
    expect(dataRow[14].numeric).toBe(true);
    expect(dataRow[14].style?.numFmt).toBe('0.00%');

    const styles = buildStyleSheet(sheet.rows);
    expect(styles.xml).toContain('formatCode="0.00%"');
    expect(styles.xml).not.toContain('0.00&quot;%&quot;');
  });

  it('xử lý COF trống (null), COF bằng 0 và margin âm chính xác', () => {
    const noCofResult = calcRateReductionForLoan({
      balance: 1_000_000_000,
      standardRateAnnual: 0.09,
      proposedRateAnnual: 0.08,
      days: 30,
      cofAnnual: null,
    });
    const negativeMarginResult = calcRateReductionForLoan({
      balance: 1_000_000_000,
      standardRateAnnual: 0.09,
      proposedRateAnnual: 0.07,
      days: 30,
      cofAnnual: 0.085,
    });
    const zeroCofResult = calcRateReductionForLoan({
      balance: 1_000_000_000,
      standardRateAnnual: 0.08,
      proposedRateAnnual: 0.07,
      days: 30,
      cofAnnual: 0,
    });

    const sheet = buildRateReductionQuickSheet({
      items: [
        {
          name: 'Không COF',
          account: '',
          tenorLabel: '3 tháng',
          balance: 1_000_000_000,
          riskCoefficientStr: '1',
          standardRateAnnual: 0.09,
          proposedRateAnnual: 0.08,
          applyLabel: '1 tháng',
          daysStr: '30',
          cofAnnual: null,
          result: noCofResult,
        },
        {
          name: 'Margin âm',
          account: '',
          tenorLabel: '3 tháng',
          balance: 1_000_000_000,
          riskCoefficientStr: '1',
          standardRateAnnual: 0.09,
          proposedRateAnnual: 0.07,
          applyLabel: '1 tháng',
          daysStr: '30',
          cofAnnual: 0.085,
          result: negativeMarginResult,
        },
        {
          name: 'COF 0',
          account: '',
          tenorLabel: '3 tháng',
          balance: 1_000_000_000,
          riskCoefficientStr: '1',
          standardRateAnnual: 0.08,
          proposedRateAnnual: 0.07,
          applyLabel: '1 tháng',
          daysStr: '30',
          cofAnnual: 0,
          result: zeroCofResult,
        },
      ],
      totalBalance: 3_000_000_000,
      totalReduced:
        noCofResult.interestReduced + negativeMarginResult.interestReduced + zeroCofResult.interestReduced,
    });

    const rowNoCof = sheet.rows[4];
    expect(rowNoCof[12].value).toBe('—');
    expect(rowNoCof[12].numeric).toBeUndefined();
    expect(rowNoCof[13].value).toBe('—');
    expect(rowNoCof[14].value).toBe('—');

    const rowNeg = sheet.rows[5];
    expect(rowNeg[14].value).toBeCloseTo(-0.015, 10);
    expect(rowNeg[14].numeric).toBe(true);
    expect(rowNeg[14].style?.numFmt).toBe('0.00%');

    const rowZero = sheet.rows[6];
    expect(rowZero[12].value).toBe(0);
    expect(rowZero[12].numeric).toBe(true);
    expect(rowZero[12].style?.numFmt).toBe('0.00%');
    expect(rowZero[13].value).toBeCloseTo(0.08, 10);
    expect(rowZero[14].value).toBeCloseTo(0.07, 10);
  });
});
