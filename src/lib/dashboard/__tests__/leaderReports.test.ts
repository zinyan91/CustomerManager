import { describe, it, expect } from 'vitest';
import { debtHighlight, disbursementHighlight, filterDebtCustomers } from '../leaderReports';
import type { DebtReport, DebtReportRow } from '../../../types/debtReport';
import type { DisbursementReport, DisbursementRow } from '../../../types/disbursementReport';

const debtRow = (code: string, group: number | null, debt: number): DebtReportRow => ({
  customerCode: code, customerName: code, selfGroup: group, cicGroup: group, totalDebt: debt,
  provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: null,
});
const debtReport = (period: string, rows: DebtReportRow[]): DebtReport => ({ period, fileName: 'x.xlsx', rows });

describe('debtHighlight', () => {
  it('lấy kỳ mới nhất dù danh sách không theo thứ tự, so với kỳ ngay trước', () => {
    const h = debtHighlight([
      debtReport('2026-11-30', [debtRow('A', 1, 600), debtRow('B', 3, 400), debtRow('C', null, 50), debtRow('D', null, 0)]),
      debtReport('2026-10-31', [debtRow('A', 1, 600), debtRow('B', 1, 400)]),
    ])!;
    expect(h.period).toBe('2026-11-30');
    expect(h.previousPeriod).toBe('2026-10-31');
    expect(h.shares.groups.find(g => g.group === 3)!.share).toBeCloseTo(400 / 1050);
    // Nhóm cao trước; trống nhóm mà còn dư nợ là nhóm 1; tất toán (dư nợ 0, trống nhóm) bỏ
    expect(h.customers.map(c => [c.code, c.group, c.prevGroup, c.worse])).toEqual([
      ['B', 3, 1, true], ['A', 1, 1, false], ['C', 1, null, false],
    ]);
  });

  it('mới một kỳ thì không có nhóm kỳ trước; chưa có kỳ nào thì null', () => {
    const h = debtHighlight([debtReport('2026-11-30', [debtRow('A', 2, 100)])])!;
    expect(h.previousPeriod).toBeNull();
    expect(h.customers[0]).toMatchObject({ prevGroup: undefined, worse: false });
    expect(debtHighlight([])).toBeNull();
  });
});

describe('filterDebtCustomers', () => {
  const rows = debtHighlight([
    debtReport('2026-11-30', [debtRow('111', 1, 10), debtRow('222', 2, 20), debtRow('333', 3, 30)]),
    debtReport('2026-10-31', [debtRow('111', 1, 10), debtRow('222', 1, 20), debtRow('333', 3, 30)]),
  ])!.customers.map(c => (c.code === '222' ? { ...c, name: 'Nguyễn Văn Đức' } : c));
  it('lọc theo nhóm, chuyển nhóm xấu hơn, và tìm tên không dấu', () => {
    expect(filterDebtCustomers(rows, 3, '').map(r => r.code)).toEqual(['333']);
    expect(filterDebtCustomers(rows, 'worse', '').map(r => r.code)).toEqual(['222']);
    expect(filterDebtCustomers(rows, 'all', 'van duc').map(r => r.code)).toEqual(['222']);
    expect(filterDebtCustomers(rows, 'all', '11').map(r => r.code)).toEqual(['111']);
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

