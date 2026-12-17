import type { IncomeReport, KqkdSheet } from '../../types/businessResult';
import { actualOf, cellValue, periodColumns, visibleRows } from '../businessResult/sheet';
import { foldSearch } from '../textFold';
import { compareMeasures, selectPeriods, type Measure } from './compareMeasures';

export function businessTrends(sheet: KqkdSheet, periods: string[], keyword: string, today = '9999-12-31') {
  const rows = visibleRows(sheet).filter(row => foldSearch(row.label).includes(foldSearch(keyword)));
  const series = new Map<string, Measure[]>();
  const dates = new Map<string, string>();
  for (const col of periodColumns(sheet)) {
    const day = col.label.trim().replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    dates.set(col.id, day);
    if (day > today) continue;
    const measures = rows.map(row => ({ name: row.label, unit: row.unit, value: cellValue(sheet, row, col) }));
    if (measures.some(m => m.value !== null)) series.set(day, measures);
  }
  const days = [...series.keys()].sort();
  const selected = selectPeriods(days, periods);
  const trends = compareMeasures(selected, series);
  const gaps = selected.flatMap(({ day }) => {
    if (!day) return [];
    const scoped = { ...sheet, columns: sheet.columns.filter(col => !dates.has(col.id) || dates.get(col.id)! <= day) };
    return scoped.columns.flatMap(col => {
      if (col.kind !== 'gap') return [];
      const plan = scoped.columns.find(c => c.id === col.plan);
      if (!plan || (plan.label.match(/\b20\d{2}\b/)?.[0] ?? day.slice(0,4)) !== day.slice(0,4)) return [];
      return rows.flatMap((row, index) => {
        const measure = series.get(day)?.[index];
        if (measure?.value == null) return [];
        const gap = cellValue(scoped, row, col);
        const target = cellValue(scoped, row, plan);
        const actual = actualOf(scoped, row);
        if (gap === null || target === null || actual === null) return [];
        return [{ ngay: day, ten: row.label, donVi: row.unit, keHoach: plan.label, mucTieu: target,
          thucHien: actual, cachTinh: row.cumulative ? 'cộng dồn theo bảng' : 'số dư tại ngày chốt',
          keHoachTruThucHien: gap, hoanThanhPhanTram: target > 0 ? actual / target * 100 : null }];
      });
    });
  });
  return { ngayCoDuLieu: days, donVi: sheet.unitNote, dienBien: trends, gapTheoKy: gaps };
}
export function incomeTrends(reports: IncomeReport[], periods: string[], keyword: string) {
  const units = new Map<string, Map<string, IncomeReport>>();
  for (const report of [...reports].sort((a,b) => a.day.localeCompare(b.day))) {
    if (!units.has(report.code)) units.set(report.code, new Map());
    const byMonth = units.get(report.code)!;
    for (let m = 1; m <= Number(report.day.slice(5,7)); m++) {
      const month = report.day.slice(0,5) + String(m).padStart(2,'0');
      if (report.rows.some(row => row.values[m-1] != null)) byMonth.set(month, report);
    }
  }
  return [...units].map(([code,byMonth]) => {
    const selected = selectPeriods([...byMonth.keys()], periods);
    const series = new Map<string, Measure[]>();
    const sources: Record<string,string> = {};
    for (const [month, report] of byMonth) {
      sources[month] = report.day;
      const index = Number(month.slice(5))-1;
      series.set(month, report.rows.filter(row => foldSearch(row.label).includes(foldSearch(keyword)))
        .map(row => ({ name: row.label, unit: 'đồng', value: row.values[index] ?? null })));
    }
    for (const entry of selected) {
      if (entry.key.length !== 10) continue;
      const report = reports.find(r => r.code === code && r.day === entry.key);
      if (!report) continue;
      entry.day = entry.key;
      const index = Number(entry.key.slice(5,7))-1;
      series.set(entry.day, report.rows.filter(row => foldSearch(row.label).includes(foldSearch(keyword)))
        .map(row => ({ name: row.label, unit: 'đồng', value: row.values[index] ?? null })));
    }
    return { donVi: [...byMonth.values()].at(-1)?.unit, ngayChotTheoThang: sources, dienBien: compareMeasures(selected, series) };
  });
}

