import { defaultWeekColumn } from './seed';
import { todayIso } from '../utils';
import type { KqkdDiffColumn, KqkdRow, KqkdSheet } from '../../types/businessResult';
import { readImportDate } from './importFiles';
import { addDiffColumn, cellValue, periodColumns, updateColumn } from './sheet';

export function dated(sheet: KqkdSheet) {
  return periodColumns(sheet).flatMap(column => {
    const date = readImportDate(column.label);
    return date ? [{ column, date }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

function monthly(days: ReturnType<typeof dated>) {
  return new Map(days.map(day => [day.date.slice(0, 7), day]));
}

export const comparisonLabels = ['+/- tuần', '+/- tháng'] as const;

export function savedComparison(sheet: KqkdSheet, label: string) {
  return sheet.columns.find((c): c is KqkdDiffColumn => c.kind === 'diff' && c.label.trim().toLowerCase() === label);
}

export function setComparison(sheet: KqkdSheet, label: string, minuend: string, subtrahend: string) {
  const existing = savedComparison(sheet, label);
  const next = existing
    ? updateColumn(sheet, existing.id, { label, minuend, subtrahend })
    : addDiffColumn(sheet, label, minuend, subtrahend);
  return markComparison(next, savedComparison(next, label)!.id);
}

function markComparison(sheet: KqkdSheet, id: string) {
  const comparisonPeriod = dated(sheet).at(-1)?.column.id;
  return { ...sheet, columns: sheet.columns.map(c => c.kind === 'diff' && c.id === id ? { ...c, comparisonPeriod } : c) };
}

export function changeComparisonDate(sheet: KqkdSheet, col: KqkdDiffColumn, patch: Partial<Pick<KqkdDiffColumn, 'minuend' | 'subtrahend'>>) {
  return markComparison(updateColumn(sheet, col.id, { minuend: col.minuend, subtrahend: col.subtrahend, ...patch }), col.id);
}

export function comparisonDefaults(sheet: KqkdSheet, label: string) {
  const days = dated(sheet);
  const end = days.at(-1);
  if (!end) return savedComparison(sheet, label);
  const previousWeek = workWeek(end.date).monday - 7 * DAY;
  const previous = days.findLast(({ date }) => {
    if (label === '+/- tháng') return monthIndex(end.date) - monthIndex(date) === 1;
    const time = Date.parse(date);
    return time >= previousWeek && time <= previousWeek + 4 * DAY;
  });
  const saved = savedComparison(sheet, label);
  const isSeed = saved?.id === defaultWeekColumn.id && saved.minuend === defaultWeekColumn.minuend &&
    saved.subtrahend === defaultWeekColumn.subtrahend && label === defaultWeekColumn.label;
  if (saved?.comparisonPeriod === end.column.id) return saved;
  if (saved && !saved.comparisonPeriod && !isSeed && saved.minuend === end.column.id &&
      days.some(day => day.column.id === saved.subtrahend && day.date < end.date)) return saved;
  const column: KqkdDiffColumn = {
    kind: 'diff', id: saved?.id ?? (label === '+/- tuần' ? 'autoWeek' : 'autoMonth'),
    label, minuend: end.column.id, subtrahend: previous?.column.id ?? '',
  };
  return column;
}

export function currentComparisons(sheet: KqkdSheet): KqkdSheet {
  const days = dated(sheet);
  const end = days.at(-1);
  if (!end) return sheet;
  const columns = sheet.columns.map(c => {
    if (c.kind !== 'diff') return c;
    const label = comparisonLabels.find(name => c.label.trim().toLowerCase() === name);
    if (label) return comparisonDefaults(sheet, label) ?? c;
    const base = days.find(d => d.column.id === c.subtrahend);
    if (c.comparisonPeriod !== end.column.id && base?.date.endsWith('-12-31') &&
        c.label.trim() === '+/- ' + base.column.label && base.date < end.date) {
      return { ...c, minuend: end.column.id };
    }
    return c;
  });
  return { ...sheet, columns };
}

export function detailColumns(sheet: KqkdSheet, editing = false) {
  const days = dated(sheet);
  const latest = monthly(days);
  const older = new Set(days.filter(day => latest.get(day.date.slice(0, 7)) !== day).map(day => day.column.id));
  const columns = currentComparisons(sheet).columns.filter(c => !older.has(c.id));
  if (editing || !days.length) return columns;
  const details = columns.filter(c => c.kind !== 'diff' || (
    !['diff0831', 'diff0930'].includes(c.id) && !comparisonLabels.some(label => c.label.trim().toLowerCase() === label)
  ));
  const index = details.findIndex(c => c.id === days.at(-1)!.column.id);
  details.splice(index + 1, 0, ...comparisonLabels.map(label => comparisonDefaults(sheet, label)!));
  return details;
}

function monthIndex(date: string) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
}

const DAY = 86400000;

export function workWeek(today: string) {
  const end = Date.parse(today);
  const offset = (new Date(end).getUTCDay() + 6) % 7;
  const monday = end - offset * DAY;
  return { monday, friday: monday + 4 * DAY, end };
}

function currentWeek(days: ReturnType<typeof dated>, today: string) {
  const { monday, friday, end } = workWeek(today);
  return days.filter(({ date }) => {
    const time = Date.parse(date);
    return time >= monday && time <= Math.min(friday, end);
  });
}

export function weekChart(sheet: KqkdSheet, row: KqkdRow, today = todayIso()) {
  const { monday, friday } = workWeek(today);
  const first = workWeek(today.slice(0, 7) + '-01');
  const number = 1 + (monday - first.monday) / (7 * DAY);
  const start = new Date(monday);
  const finish = new Date(friday);
  const pad = (n: number) => String(n).padStart(2, '0');
  const from = pad(start.getUTCDate()) + (start.getUTCMonth() === finish.getUTCMonth() ? '' : '/' + pad(start.getUTCMonth() + 1));
  const to = pad(finish.getUTCDate()) + '/' + pad(finish.getUTCMonth() + 1);
  const deltas = new Map(changes(sheet, row, 'week', today).map(p => [Date.parse(p.date), p.delta]));
  const data = Array.from({ length: 5 }, (_, index) => ({
    label: 'Thứ ' + (index + 2),
    delta: deltas.get(monday + index * DAY) ?? null,
  }));
  return { title: 'Tuần ' + number + ' (' + from + '–' + to + ')', data };
}

export function changes(sheet: KqkdSheet, row: KqkdRow, mode: 'week' | 'month', today = todayIso()) {
  const days = dated(sheet);
  const end = days.at(-1);
  if (!end) return [];
  const periods = mode === 'week'
    ? currentWeek(days, today).filter(p => cellValue(sheet, row, p.column) !== null)
    : [...monthly(days).values()].filter(p => monthIndex(end.date) - monthIndex(p.date) <= 3);
  return periods.slice(1).flatMap(({ column, date }, i) => {
    const from = periods[i];
    if (mode === 'month' && monthIndex(date) - monthIndex(from.date) !== 1) return [];
    const delta = cellValue(sheet, row, {
      kind: 'diff', id: 'change', label: '', minuend: column.id, subtrahend: from.column.id,
    });
    return delta === null ? [] : [{ from: from.column.label, to: column.label, date, delta }];
  });
}
export function olderMonthIds(sheet: KqkdSheet) {
  const dates = [...monthly(dated(sheet)).values()];
  return new Set(dates.slice(0, -5)
    .filter(day => day.date !== '2025-12-31')
    .map(day => day.column.id));
}
