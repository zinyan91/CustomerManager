import { describe, expect, it } from 'vitest';
import type { DebtReportRow } from '../../../types/debtReport';
import { debtReportTotals } from '../transitions';
import { buildGroupSharesTable, debtGroupShares } from '../groupShares';

function row(code: string, self: number | null, cic: number | null, debt: number): DebtReportRow {
  return {
    customerCode: code, customerName: `KH ${code}`, selfGroup: self, cicGroup: cic, totalDebt: debt,
    provisionThisMonth: 0, provisionLastMonth: 0, provisionDelta: 0, higherGroupLender: '', period: null,
  };
}

const rows = [
  row('A', 3, 3, 90),
  row('B', 2, 2, 200),
  row('C', 1, 2, 300),
  row('E', 4, 5, 70),
  row('F', 1, 1, 999),
  // Một KH hai dòng khác nhóm: cả KH xếp nhóm cao nhất.
  row('G', 1, 1, 100),
  row('G', 2, 2, 41),
  // Còn dư nợ nhưng trống nhóm: tính nhóm 1.
  row('H', null, null, 200),
  // Tất toán trong kỳ: không tính.
  row('D', null, null, 0),
];

describe('debtGroupShares', () => {
  const s = debtGroupShares(rows);

  it('đủ nhóm 1–5, nhóm không có KH bằng 0', () => {
    expect(s.groups.map(g => [g.group, g.count, g.debt])).toEqual([
      [1, 2, 1199],
      [2, 3, 641],
      [3, 1, 90],
      [4, 0, 0],
      [5, 1, 70],
    ]);
  });

  it('tổng dư nợ các nhóm khớp tổng dư nợ kỳ, tổng tỷ lệ bằng 1', () => {
    expect(s.debt).toBe(debtReportTotals(rows).totalDebt);
    expect(s.groups.reduce((t, g) => t + g.debt, 0)).toBe(s.debt);
    expect(s.groups.reduce((t, g) => t + g.share, 0)).toBeCloseTo(1, 12);
    expect(s.count).toBe(7);
    expect(s.groups.map(g => g.share)).toEqual([0.5995, 0.3205, 0.045, 0, 0.035]);
  });

  it('kỳ không có dư nợ: tỷ lệ 0, không chia cho 0', () => {
    const empty = debtGroupShares([row('D', null, null, 0)]);
    expect(empty.debt).toBe(0);
    expect(empty.groups.every(g => g.share === 0 && g.count === 0)).toBe(true);
    expect(buildGroupSharesTable(empty).totals).toEqual([null, 0, 0, 0]);
  });
});

describe('buildGroupSharesTable', () => {
  it('năm dòng nhóm 1–5, hàng TỔNG CỘNG 100%', () => {
    const t = buildGroupSharesTable(debtGroupShares(rows));
    expect(t.rows.map(r => r[0])).toEqual(['Nhóm 1', 'Nhóm 2', 'Nhóm 3', 'Nhóm 4', 'Nhóm 5']);
    expect(t.totals).toEqual([null, 7, 2000, 1]);
  });
});
