import type { IncomeReport } from '../../types/businessResult';

export function incomeSeries(report: IncomeReport) {
  const read = (label: string) => report.rows.find(row => row.label === label)?.values;
  const income = read('A. THU HOẠT ĐỘNG');
  const cost = read('B. CHI HOẠT ĐỘNG');
  const gross = read('C. LN trước DPRR');
  const provision = read('D. DPRR');
  const profit = read('E. LN trước thuế TNDN');
  function point(i: number) {
    const expense = cost?.[i];
    return {
      month: 'T' + (i + 1),
      income: income?.[i] ?? null,
      cost: expense == null ? null : -expense || 0,
      gross: gross?.[i] ?? null,
      provision: provision?.[i] ?? null,
      profit: profit?.[i] ?? null,
    };
  }
  return {
    months: Array.from({ length: Number(report.day.slice(5,7)) }, (_, i) => point(i)),
    total: point(12),
  };
}
