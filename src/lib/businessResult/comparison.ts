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

export function changes(sheet: KqkdSheet, row: KqkdRow, mode: 'week' | 'month') {
  const days = dated(sheet);
  const end = days.at(-1);
  if (!end) return [];
  const start = Date.parse(end.date) - 6 * 86400000;
  const periods = mode === 'week' ? days : [...monthly(days).values()];
  const available = periods.filter(p => cellValue(sheet, row, p.column) !== null);
  return available.slice(1).flatMap(({ column, date }, i) => {
    if (mode === 'week' && Date.parse(date) < start) return [];
    const from = available[i].column;
    const delta = cellValue(sheet, row, {
      kind: 'diff', id: 'change', label: '', minuend: column.id, subtrahend: from.id,
    })!;
    return [{ from: from.label, to: column.label, delta }];
  });
}
