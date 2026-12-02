import { describe, expect, it } from 'vitest';
import type { DebtReport, DebtReportRow } from '../../../types/debtReport';
import { compareDebtReports } from '../transitions';
import { buildDebtReportTable, debtCellTone } from '../tables';
import { buildGroupedDebtTable, buildGroupedSummaryTable, filterGroupedDebt, listGroupedDebt, summarizeGroupedDebt } from '../groupedDebt';

function row(code: string, self: number | null, cic: number | null, debt: number, extra: Partial<DebtReportRow> = {}): DebtReportRow {
  return {
    customerCode: code, customerName: `KH ${code}`, selfGroup: self, cicGroup: cic, totalDebt: debt,
    provisionThisMonth: debt / 10, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: null, ...extra,
  };
}
const report = (period: string, rows: DebtReportRow[]): DebtReport => ({ period, fileName: `${period}.xlsx`, rows });

const t10 = report('2026-10-31', [
  row('A', 2, 2, 100),
  row('B', 1, 1, 200),
  row('C', 1, 2, 300, { higherGroupLender: '830-HC' }),
  row('D', 3, 3, 50),
]);
const t11 = report('2026-11-30', [
  row('A', 3, 3, 90),
  row('B', 2, 2, 200),
  row('C', 1, 2, 300, { higherGroupLender: '830-HC' }),
  row('E', 4, 5, 70, { higherGroupLender: '357-LP' }),
  row('F', 1, 1, 999),
  // Tất toán trong kỳ: file vẫn còn dòng, trống nhóm, dư nợ 0, hoàn nhập dự phòng.
  row('D', null, null, 0, { provisionLastMonth: 5, provisionDelta: -5 }),
]);

describe('listGroupedDebt', () => {
  it('lấy mọi KH nhóm 2–5 kỳ này, đánh dấu hiện hữu / mới vào nhóm và nhóm do CIC kéo lên', () => {
    const list = listGroupedDebt(t11, t10);
    expect(list.map(c => [c.customerCode, c.group, c.prevGroup, c.status, c.byCic])).toEqual([
      ['E', 5, null, 'new', true],
      ['A', 3, 2, 'existing', false],
      ['C', 2, 2, 'existing', true],
      ['B', 2, 1, 'new', false],
    ]);
  });

  it('không có kỳ so sánh thì không xếp hiện hữu / mới', () => {
    const list = listGroupedDebt(t11, null);
    expect(list.every(c => c.status === null && c.prevGroup === undefined)).toBe(true);
    expect(list.find(c => c.customerCode === 'C')?.byCic).toBe(true);
  });

  it('lọc theo tình trạng và theo CIC', () => {
    const list = listGroupedDebt(t11, t10);
    expect(filterGroupedDebt(list, 'existing').map(c => c.customerCode)).toEqual(['A', 'C']);
    expect(filterGroupedDebt(list, 'new').map(c => c.customerCode)).toEqual(['E', 'B']);
    expect(filterGroupedDebt(list, 'cic').map(c => c.customerCode)).toEqual(['E', 'C']);
    expect(filterGroupedDebt(list, 'bad').map(c => c.customerCode)).toEqual(['E', 'A']);
  });
});

describe('summarizeGroupedDebt', () => {
  it('cộng số KH, hiện hữu, mới, dư nợ, TLDP theo từng nhóm; tỷ trọng trên tổng dư nợ kỳ', () => {
    const s = summarizeGroupedDebt(listGroupedDebt(t11, t10), t11);
    expect(s.byGroup.map(g => [g.group, g.count, g.existing, g.fresh, g.debt])).toEqual([
      [2, 2, 1, 1, 500],
      [3, 1, 1, 0, 90],
      [5, 1, 0, 1, 70],
    ]);
    expect(s.total).toMatchObject({ count: 4, existing: 2, fresh: 2, cic: 2, debt: 660 });
    expect(s.portfolioDebt).toBe(1659);
    expect(s.bad).toMatchObject({ count: 2, debt: 160 });
  });

  it('bảng tổng hợp có hàng TỔNG CỘNG cộng cả số KH', () => {
    const t = buildGroupedSummaryTable(summarizeGroupedDebt(listGroupedDebt(t11, t10), t11), true);
    expect(t.rows.map(r => r[0])).toEqual(['Nhóm 2', 'Nhóm 3', 'Nhóm 5']);
    expect(t.totals.slice(1, 5)).toEqual([4, 2, 2, 660]);
  });

  it('bảng chi tiết bỏ cột kỳ trước khi không so sánh', () => {
    const withPrev = buildGroupedDebtTable(listGroupedDebt(t11, t10), 'T10/2026');
    const alone = buildGroupedDebtTable(listGroupedDebt(t11, null), null);
    expect(withPrev.columns.map(c => c.header)).toContain('Nhóm T10/2026');
    expect(withPrev.rows[0]).toContain('Mới vào nhóm');
    expect(alone.columns.map(c => c.header)).not.toContain('Tình trạng');
    expect(alone.rows[0]).toContain('CIC');
  });
});

describe('debtCellTone', () => {
  it('tô nhóm CIC cao hơn tự phân loại, TCTD nhóm cao hơn, dự phòng, bổ sung và hoàn nhập', () => {
    const t = buildDebtReportTable([
      row('X', 1, 2, 100, { provisionThisMonth: 5, provisionDelta: 5, higherGroupLender: '830-HC' }),
      row('Y', 2, 2, 100, { provisionThisMonth: 0, provisionLastMonth: 3, provisionDelta: -3 }),
    ]);
    const tones = t.rows.map(r => r.map((_, i) => debtCellTone(t, r, i)));
    expect(tones[0]).toEqual([null, null, null, null, 'higherGroup', null, 'provision', null, 'addition', 'higherGroup', null]);
    expect(tones[1]).toEqual([null, null, null, null, null, null, null, 'provision', 'release', null, null]);
  });
});

describe('compareDebtReports: KH tất toán trong kỳ', () => {
  it('dòng trống nhóm, dư nợ 0 tính là không còn dư nợ', () => {
    const closed = compareDebtReports(t10, t11).filter(t => t.kind === 'closed');
    expect(closed.map(t => [t.customerCode, t.fromGroup, t.fromDebt])).toEqual([['D', 3, 50]]);
  });
});
