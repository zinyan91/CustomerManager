import { describe, it, expect } from 'vitest';
import { debtHighlight, disbursementHighlight, kqkdAsOf } from '../leaderReports';
import type { DebtReport, DebtReportRow } from '../../../types/debtReport';
import type { DisbursementReport, DisbursementRow } from '../../../types/disbursementReport';
import type { KqkdSheet } from '../../../types/businessResult';

const debtRow = (code: string, group: number | null, debt: number): DebtReportRow => ({
  customerCode: code, customerName: code, selfGroup: group, cicGroup: group, totalDebt: debt,
  provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: null,
});
const debtReport = (period: string, rows: DebtReportRow[]): DebtReport => ({ period, fileName: 'x.xlsx', rows });

describe('debtHighlight', () => {
  it('lấy kỳ mới nhất dù danh sách không theo thứ tự, so với kỳ ngay trước', () => {
    const h = debtHighlight([
      debtReport('2026-11-30', [debtRow('A', 1, 600), debtRow('B', 3, 400)]),
      debtReport('2026-10-31', [debtRow('A', 1, 600), debtRow('B', 1, 400)]),
    ])!;
    expect(h.period).toBe('2026-11-30');
    expect(h.previousPeriod).toBe('2026-10-31');
    expect(h.shares.debt).toBe(1000);
    expect(h.shares.groups.find(g => g.group === 3)!.share).toBeCloseTo(0.4);
    expect(h.worse).toEqual({ count: 1, debt: 400 });
  });

  it('mới một kỳ thì không có số chuyển nhóm; chưa có kỳ nào thì null', () => {
    const h = debtHighlight([debtReport('2026-11-30', [debtRow('A', 1, 100)])])!;
    expect(h.previousPeriod).toBeNull();
    expect(h.worse).toBeNull();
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

describe('kqkdAsOf', () => {
  const sheet: KqkdSheet = {
    title: '', subtitle: '', unitNote: '',
    columns: [
      { id: 'c1', kind: 'value', label: '31/10' },
      { id: 'c2', kind: 'value', label: '30/11' },
      { id: 'c3', kind: 'value', label: '31/12' },
      { id: 'kh', kind: 'value', label: 'KH 2026' },
      { id: 'gap', kind: 'gap', label: 'GAP', plan: 'kh' },
    ],
    rows: [{ id: 'duNo', label: 'Dư nợ', unit: 'Tr', sub: false, cumulative: false, values: { c1: 400, c2: 450, kh: 500 } }],
  };
  it('mốc gần nhất có số, bỏ cột trống và cột kế hoạch', () => {
    expect(kqkdAsOf(sheet)).toBe('30/11');
    expect(kqkdAsOf({ ...sheet, rows: [] })).toBeNull();
  });
});
