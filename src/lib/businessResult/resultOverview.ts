import { withReportedProfit } from './reportedProfit';
import type { KqkdSheet } from '../../types/businessResult';
import { currentComparisons, dated, weekChart, workWeek } from './comparison';
import { actualOf, cellValue, visibleRows } from './sheet';

const priority = ['huyDong', 'duNo', 'casa', 'the', 'soKh', 'baoHiem', 'thuPhiSoDep', 'toi'];
const dayMs = 86400000;
export type ResultBar = { label: string; delta: number | null };
const round = (n: number) => Math.round(n * 1e6) / 1e6;
function total(bars: ResultBar[]) {
  const numbers = bars.flatMap(p => p.delta === null ? [] : [p.delta]);
  return numbers.length ? round(numbers.reduce((a, b) => a + b, 0)) : null;
}

export function resultOverview(source: KqkdSheet, selected = '', showHidden = false) {
  const dates = dated(source);
  const end = dates.find(p => p.date === selected) ?? dates.at(-1);
  if (!end) return { sheet: source, dates, date: '', metrics: [], weekTitle: '' };
  const date = end.date;
  const historical = date !== dates.at(-1)?.date;
  const future = new Set(dates.filter(p => p.date > date).map(p => p.column.id));
  const scoped = historical ? currentComparisons({
    ...source, columns: source.columns.filter(c => !future.has(c.id)),
  }) : source;
  const filtered = historical ? { ...scoped, columns: scoped.columns.filter(c =>
    c.kind !== 'diff' || (!future.has(c.minuend) && !future.has(c.subtrahend))) } : source;
  const sheet = withReportedProfit(filtered, date);
  const periods = dates.filter(p => p.date <= date);
  const { monday, end: time } = workWeek(date);
  const previousDay = periods.find(p => Date.parse(p.date) === time - dayMs);
  const previousWeek = periods.findLast(p => Date.parse(p.date) >= monday - 7 * dayMs && Date.parse(p.date) <= monday - 3 * dayMs);
  const months = new Map(periods.map(p => [p.date.slice(0, 7), p.column]));
  const month = (offset: number) => {
    const d = new Date(date.slice(0, 7) + '-01');
    d.setUTCMonth(d.getUTCMonth() + offset);
    return d.toISOString().slice(0, 7);
  };
  const gaps = sheet.columns.filter(c => c.kind === 'gap');
  const gap = gaps.find(c => c.label.includes(date.slice(0, 4))) ?? (gaps.length === 1 && !/20\d{2}/.test(gaps[0].label) ? gaps[0] : undefined);
  const planColumn = sheet.columns.find(c => c.id === gap?.plan);
  const rows = visibleRows(sheet, { includeHidden: showHidden }).filter(r => !r.sub || r.id === 'thuPhiSoDep');
  const rank = (id: string) => priority.includes(id) ? priority.indexOf(id) : priority.length;
  const metrics = rows.sort((a,b) => rank(a.id) - rank(b.id)).slice(0, 8).map(row => {
    const divisor = ['duNo','huyDong','casa'].includes(row.id) && row.unit.toLowerCase() === 'triệu đồng' ? 1000 : 1;
    const value = (column?: typeof end.column) => {
      const n = column ? cellValue(sheet, row, column) : null;
      return n === null ? null : round(n / divisor);
    };
    const rawActual = gap?.kind === 'gap' ? actualOf(sheet, row, gap) : cellValue(sheet, row, end.column);
    const actual = rawActual === null ? null : round(rawActual / divisor);
    const rawPlan = planColumn && cellValue(sheet, row, planColumn);
    const plan = value(planColumn);
    const difference = (a: number | null, b: number | null) => a === null || b === null ? null : round(a - b);
    const week = weekChart(sheet, row, date).data.map(p => ({
      label: p.label, delta: p.delta === null ? null : round(p.delta / divisor),
    }));
    const monthly = [-2,-1,0].map(i => ({
      label: 'T' + Number(month(i).slice(5)),
      delta: difference(value(months.get(month(i))), value(months.get(month(i - 1)))),
    }));
    const gapValue = actual === null ? null : value(gap);
    return {
      id: row.id, label: row.label, actual, unit: divisor === 1000 ? 'tỷ đồng' : row.unit,
      plan, gap: gapValue, percent: rawPlan && rawActual !== null ? rawActual / rawPlan * 100 : null,
      dayDelta: difference(value(end.column), value(previousDay?.column)),
      weekDelta: difference(value(end.column), value(previousWeek?.column)), monthDelta: monthly[2].delta,
      week, months: monthly, weekTotal: total(week), monthTotal: monthly.every(p => p.delta !== null) ? total(monthly) : null,
    };
  });
  const comparisonDates = {
    day: previousDay?.date,
    week: previousWeek?.date,
    month: periods.findLast(p => p.date.slice(0, 7) === month(-1))?.date,
  };
  return { sheet, dates, date, metrics, comparisonDates, weekTitle: rows.length ? weekChart(sheet, rows[0], date).title : '' };
}

export type ResultMetric = ReturnType<typeof resultOverview>['metrics'][number];
