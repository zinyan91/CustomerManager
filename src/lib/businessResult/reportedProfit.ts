import type { KqkdSheet } from '../../types/businessResult';
import { dated } from './comparison';
import { incomeSeries } from './incomeSeries';

export function withReportedProfit(sheet: KqkdSheet, cutoff: string): KqkdSheet {
  const year = cutoff.slice(0,4);
  const report = sheet.incomeReports?.filter(r => r.code === '2002' && r.day.startsWith(year) && r.day <= cutoff)
    .sort((a,b) => b.day.localeCompare(a.day))[0];
  const row = sheet.rows.find(r => r.id === 'loiNhuan' && r.unit === 'Triệu đồng');
  if (!report || !row) return sheet;
  const { months, total } = incomeSeries(report);
  if (total.profit == null) return sheet;
  const monthly: typeof row.values = {};
  const cumulative = { ...row.values };
  for (const { column, date } of dated(sheet)) {
    if (!date.startsWith(year)) continue;
    const index = Number(date.slice(5,7)) - 1;
    const lastDay = new Date(Date.UTC(Number(year), index + 1, 0)).toISOString().slice(0,10);
    const closed = date === report.day || (date === lastDay && date < report.day);
    const value = closed ? months[index]?.profit : null;
    monthly[column.id] = value == null ? null : value / 1e6;
    const prior = months.slice(0,index + 1);
    cumulative[column.id] = date === report.day ? total.profit / 1e6
      : closed && prior.every(m => m.profit != null)
        ? prior.reduce((sum,m) => sum + (m.profit ?? 0),0) / 1e6 : null;
  }
  return { ...sheet, rows: sheet.rows.filter(r => r.id !== 'reportedMonthlyProfit').flatMap(r => r !== row ? [r] : [
    { ...row, label: 'LNTT lũy kế', cumulative: false, values: cumulative },
    { ...row, id: 'reportedMonthlyProfit', label: 'LNTT tháng', sub: true, hidden: true, values: monthly },
  ]) };
}

export function reportingSheet(sheet: KqkdSheet) {
  const cutoff = dated(sheet).at(-1)?.date;
  return cutoff ? withReportedProfit(sheet, cutoff) : sheet;
}
