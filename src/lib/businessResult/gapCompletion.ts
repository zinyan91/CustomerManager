import type { KqkdSheet } from '../../types/businessResult';
import { actualOf, cellValue, visibleRows } from './sheet';

export function gapCompletion(sheet: KqkdSheet, gapId: string) {
  const gapColumn = sheet.columns.find(column => column.id === gapId && column.kind === 'gap');
  if (gapColumn?.kind !== 'gap') return [];
  const planColumn = sheet.columns.find(column => column.id === gapColumn.plan && column.kind === 'value');
  if (!planColumn) return [];

  return visibleRows(sheet).flatMap(row => {
    if (row.sub) return [];
    const plan = cellValue(sheet, row, planColumn);
    const actual = actualOf(sheet, row, gapColumn);
    const gap = cellValue(sheet, row, gapColumn);
    if (plan === null || plan === 0 || actual === null || gap === null) return [];
    const percent = actual / plan * 100;
    return Number.isFinite(percent) ? [{ id: row.id, label: row.label, actual, plan, gap, percent }] : [];
  });
}
