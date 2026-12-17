import { dated, workWeek } from './comparison';
import { selectCards } from './metricCard';
import type { resultOverview } from './resultOverview';
import { cellValue } from './sheet';

export const ranges = { week: 'Tuần', month: 'Tháng', year: 'Năm' };
export type TrendRange = keyof typeof ranges;
type Overview = ReturnType<typeof resultOverview>;
type Day = ReturnType<typeof dated>[number];
const day = 86400000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const shortDate = (s: string) => s.slice(5).split('-').reverse().join('/');
const monthStart = (year: number, index: number) => Date.UTC(year, index, 1);

export function trendTitle(date: string, range: TrendRange) {
  const year = date.slice(0, 4);
  if (range === 'year') return 'Năm ' + year;
  if (range === 'month') return 'Tháng ' + date.slice(5, 7) + '/' + year;
  const { monday, friday } = workWeek(date);
  const first = workWeek(date.slice(0, 7) + '-01').monday;
  const number = 1 + (monday - first) / (7 * day);
  return 'Tuần ' + number + ' (' + shortDate(iso(monday)) + '–' + shortDate(iso(friday)) + '/' + year + ')';
}

export function trendPeriods(dates: string[], range: TrendRange) {
  const periods = new Map<string, string>();
  for (const date of [...dates].sort()) {
    const key = range === 'week' ? iso(workWeek(date).monday) : date.slice(0, range === 'year' ? 4 : 7);
    periods.set(key, date);
  }
  return [...periods.values()].reverse();
}

function intervals(date: string, range: TrendRange, days: Day[]) {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7)) - 1;
  const last = (start: number, end: number) => days.findLast(p => p.date >= iso(start) && p.date < iso(end));
  const monthEnd = (index: number) => last(monthStart(year, index), monthStart(year, index + 1));
  if (range === 'year') return Array.from({ length: 12 }, (_, i) => ({
    label: 'T' + (i + 1), from: monthEnd(i - 1), to: monthEnd(i),
  }));
  if (range === 'week') {
    const { monday } = workWeek(date);
    const at = (i: number) => days.find(p => p.date === iso(monday + i * day));
    return Array.from({ length: 5 }, (_, i) => ({ label: 'Thứ ' + (i + 2), from: at(i ? i - 1 : -3), to: at(i) }));
  }
  const start = monthStart(year, month);
  const end = monthStart(year, month + 1);
  const first = workWeek(iso(start)).monday;
  const weeks = [];
  let previous = monthEnd(month - 1);
  for (let monday = first; monday < end; monday += day * 7) {
    const current = last(Math.max(start, monday), Math.min(end, monday + 7 * day));
    weeks.push({ label: 'Tuần ' + (weeks.length + 1), from: previous, to: current });
    previous = current;
  }
  return weeks;
}

export function trendReport(view: Overview, range: TrendRange, focus = '') {
  const days = dated(view.sheet);
  const periods = intervals(view.date, range, days);
  const charts = selectCards(view.metrics).map(metric => {
    const row = view.sheet.rows.find(r => r.id === metric.id)!;
    const factor = metric.unit === 'tỷ đồng' && row.unit.toLowerCase() === 'triệu đồng' ? 1000 : 1;
    const difference = (from?: Day, to?: Day) => {
      if (!from || !to) return null;
      const a = cellValue(view.sheet, row, from.column);
      const b = cellValue(view.sheet, row, to.column);
      return a === null || b === null ? null : Math.round((b - a) / factor * 1e6) / 1e6;
    };
    const bars = periods.map(p => ({ label: p.label, delta: difference(p.from, p.to) }));
    const available = periods.filter((_, i) => bars[i].delta !== null);
    const from = available[0]?.from;
    const to = available.at(-1)?.to;
    const format = from?.date.slice(0, 4) !== to?.date.slice(0, 4)
      ? (date: string) => date.split('-').reverse().join('/') : shortDate;
    const span = from && to ? format(from.date) + ' – ' + format(to.date) : '';
    return { id: metric.id, label: metric.label, unit: metric.unit, bars, span, total: difference(from, to) };
  });
  charts.sort((a, b) => Number(b.id === focus) - Number(a.id === focus));
  return { range, title: trendTitle(view.date, range), date: view.date, charts };
}

export type TrendReport = ReturnType<typeof trendReport>;
