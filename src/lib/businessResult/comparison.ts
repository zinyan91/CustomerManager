import { todayIso } from '../utils';
import type { KqkdRow, KqkdSheet } from '../../types/businessResult';
import { readImportDate } from './importFiles';
import { cellValue, periodColumns } from './sheet';

function dated(sheet: KqkdSheet) {
  return periodColumns(sheet).flatMap(column => {
    const date = readImportDate(column.label);
    return date ? [{ column, date }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

function monthly(days: ReturnType<typeof dated>) {
  return new Map(days.map(day => [day.date.slice(0, 7), day]));
}

export function detailColumns(sheet: KqkdSheet, editing = false) {
  const days = dated(sheet);
  const latest = monthly(days);
  const older = new Set(days.filter(day => latest.get(day.date.slice(0, 7)) !== day).map(day => day.column.id));
  return sheet.columns.filter(c => !older.has(c.id) && (editing || days.length < 2 || c.kind !== 'diff' ||
    !['diffWeek', 'diffMonth', 'diff0831', 'diff0930'].includes(c.id) && !/tuần|tháng/i.test(c.label)));
}

function monthIndex(date: string) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
}

const DAY = 86400000;

function workWeek(today: string) {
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
