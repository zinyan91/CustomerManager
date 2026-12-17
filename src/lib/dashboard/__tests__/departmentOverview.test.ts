import { expect, it } from 'vitest';
import { alertCounts, loanFlows, rankedDebt, yearProgress } from '../departmentOverview';

it('đếm riêng khoản quá hạn và giữ khoản đến hạn hôm nay ở nhóm chưa quá hạn', () => {
  expect(alertCounts()).toBeNull();
  expect(alertCounts([{ daysLeft: -1 }, { daysLeft: 0 }, { daysLeft: 5 }])).toEqual({ overdue: 1, upcoming: 2 });
});

it('tính tăng trưởng ròng theo biến động dư nợ đầu và cuối kỳ', () => {
  const totals = { openingBalance: 10, closingBalance: 8, disbursed: 3, collected: 5, customers: 1, disbursedLoans: 1, settledLoans: 0 };
  expect(loanFlows({ period: '2026-12-15', rows: [], totals }).map(row => row.amount)).toEqual([3, 5, -2]);
});

it('xếp dư nợ giảm dần và tránh chia cho 0', () => {
  const row = { code: 'a', name: 'A', group1: 0, group2: 0, group3: 0, group4: 0, group5: 0, total: 0 };
  const rows = [{ ...row, total: 2 }, { ...row, code: 'b', total: 8 }];
  expect(rankedDebt({ rows, totals: { ...row, total: 10 } }).map(r => r.width)).toEqual([100, 25]);
  expect(rows[0].total).toBe(2);
  expect(rankedDebt({ rows: [row], totals: row })[0].width).toBe(0);
});

it('vạch tiến độ tính đủ số ngày của năm nhuận', () => {
  expect(yearProgress('2024-12-31')).toBe(100);
  expect(yearProgress('2024-02-29')).toBeCloseTo(60 / 366 * 100);
});
