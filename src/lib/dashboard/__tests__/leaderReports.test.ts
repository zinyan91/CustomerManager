import { describe, it, expect } from 'vitest';
import { debtHighlight, disbursementHighlight } from '../leaderReports';
import type { DebtReport, DebtReportRow } from '../../../types/debtReport';
import type { DisbursementReport, DisbursementRow } from '../../../types/disbursementReport';

const debtRow = (code: string, group: number | null, debt: number): DebtReportRow => ({
  customerCode: code, customerName: code, selfGroup: group, cicGroup: group, totalDebt: debt,
  provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: null,
});
const debtReport = (period: string, rows: DebtReportRow[]): DebtReport => ({ period, fileName: 'x.xlsx', rows });

describe('debtHighlight', () => {
  it('lấy tỷ lệ nhóm của kỳ mới nhất dù danh sách không theo thứ tự; chưa có kỳ nào thì null', () => {
    const h = debtHighlight([
      debtReport('2026-11-30', [debtRow('A', 1, 600), debtRow('B', 3, 400), debtRow('C', null, 50), debtRow('D', null, 0)]),
      debtReport('2026-10-31', [debtRow('A', 1, 600), debtRow('B', 1, 400)]),
    ])!;
    expect(h.period).toBe('2026-11-30');
    expect(h.shares.groups.find(g => g.group === 3)!.share).toBeCloseTo(400 / 1050);
    expect(debtHighlight([])).toBeNull();
  });
});

describe('disbursementHighlight', () => {
  const row = (p: Partial<DisbursementRow>) => ({ customerCode: 'A', customerName: 'A', openingBalance: 0, disbursed: 0, collected: 0, closingBalance: 0, openDate: null, dueDate: null, limit: 0, ...p }) as DisbursementRow;
  it('cộng số của kỳ mới nhất', () => {
    const reports: DisbursementReport[] = [
      { period: '2026-10-31', fileName: 'a', rows: [row({ disbursed: 999 })] },
      { period: '2026-11-30', fileName: 'b', rows: [row({ openingBalance: 100, disbursed: 50, collected: 30, closingBalance: 120 })] },
    ];
    const h = disbursementHighlight(reports)!;
    expect(h.period).toBe('2026-11-30');
    expect(h.totals).toMatchObject({ openingBalance: 100, disbursed: 50, collected: 30, closingBalance: 120 });
    expect(disbursementHighlight([])).toBeNull();
  });
});

