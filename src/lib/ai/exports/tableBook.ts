import { buildMultiSheetXlsx, type XlsxSheet } from '../../xlsxWriter';
import { NUM_FMT_ACCOUNTING, ST } from '../../reports/sheetStyles';

type Cell = string | number | null;
export function tableSheet(name: string, labels: string[], rows: Cell[][]): XlsxSheet {
  if (!labels.length || !rows.length) throw new Error('Không có dữ liệu để xuất ' + name);
  return {
    name,
    freeze: { rows: 1, cols: 1 },
    colWidths: labels.map((label,i) => Math.min(64, rows.reduce((width,row) =>
      Math.max(width, String(row[i] ?? '').length + 4), Math.max(20, label.length + 4)))),
    rows: [
      labels.map(value => ({ value, style: { bold: true, wrap: true, fill: 'DCEAF5', border: true } })),
      ...rows.map(row => row.map((value, i) => typeof value === 'number'
        ? { value, numeric: true, style: { ...ST.money, numFmt: labels[i].startsWith('%') ? '0.00%' :
          Number.isInteger(value) ? NUM_FMT_ACCOUNTING : '#,##0.00####;(#,##0.00####);"-"' } }
        : { value: value ?? '', style: { wrap: true, border: true } })),
    ],
  };
}

export function tableBook(name: string, sheets: XlsxSheet[]) {
  if (!sheets.length) throw new Error('Không có dữ liệu để xuất ' + name);
  return { name, bytes: buildMultiSheetXlsx(sheets) };
}

export function pickPeriod<T>(items: T[], key: (item: T) => string, period: string, today: string) {
  const choices = items.filter(item => key(item) <= today && (!period || key(item) === period ||
    (period.length === 7 && key(item).startsWith(period+'-'))));
  const item = choices.sort((a,b) => key(b).localeCompare(key(a)))[0];
  if (!item) throw new Error('Không có dữ liệu đã lưu cho kỳ ' + (period || 'gần nhất'));
  return item;
}
