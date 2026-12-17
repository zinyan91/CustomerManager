import { expect, it } from 'vitest';
import { incomeSeries } from './incomeSeries';

it('cuts off future months, preserves reversals and reads reported earnings and totals', () => {
  const result = incomeSeries({ day: '2026-02-28', code: '', unit: '', rows: [
    { label: 'B. CHI HOẠT ĐỘNG', values: [-12, 3, 0] },
    { label: 'E. LN trước thuế TNDN', values: [-2, 0, ...Array(10).fill(null), -1] },
  ] });
  expect(result.months.map(m => [m.cost,m.profit,m.income])).toEqual([[12,-2,null],[-3,0,null]]);
  expect(result.total.profit).toBe(-1);
  expect(result.total.cost).toBeNull();
});
