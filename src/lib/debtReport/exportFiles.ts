import { buildMultiSheetXlsx, columnLetter, type XlsxCell, type XlsxSheet, type XlsxStyle } from '../xlsxWriter';
import { NUM_FMT_ACCOUNTING, ST, ST_TOTAL } from '../reports/sheetStyles';
import type { DebtCellTone, DebtColKind, DebtTable } from './tables';
import { debtCellRowSpan, debtCellTone, formatDebtCell, totalLabelSpan } from './tables';

export interface DebtExportSection {
  /** Tên sheet Excel. */
  sheetName: string;
  title: string;
  table: DebtTable;
}

const COL_WIDTH: Record<DebtColKind, number> = { index: 6, code: 12, text: 30, group: 13, money: 17, date: 12, count: 10, percent: 12 };

/** Nền ô theo nghĩa (Excel không dùng màu chữ): đỏ nhạt nhóm cao hơn / bổ sung, vàng nhạt dự phòng, xanh nhạt hoàn nhập. */
const TONE_FILL: Record<DebtCellTone, string> = {
  higherGroup: 'FDE2E1', addition: 'FDE2E1', provision: 'FEF3C7', release: 'DCFCE7',
};

const PERCENT: XlsxStyle = { ...ST.money, numFmt: '0.00%' };

function bodyStyle(kind: DebtColKind): XlsxStyle {
  if (kind === 'money') return ST.money;
  if (kind === 'percent') return PERCENT;
  if (kind === 'text') return ST.left;
  return ST.center;
}

function sectionSheet({ sheetName, title, table }: DebtExportSection): XlsxSheet {
  const width = table.columns.length;
  const last = columnLetter(width - 1);
  const titleRow: XlsxCell[] = [{ value: title, style: ST.title }, ...Array.from({ length: width - 1 }, () => ({ value: '' }))];
  const header: XlsxCell[] = table.columns.map(c => ({ value: c.header, style: ST.headerCenter }));
  const customerMerges: string[] = [];
  const body = table.rows.map((row, r) => row.map((v, i): XlsxCell => {
    const height = debtCellRowSpan(table, r, i);
    if (height > 1) {
      const col = columnLetter(i);
      const start = r + 3;
      customerMerges.push(`${col}${start}:${col}${start + height - 1}`);
    }
    const kind = table.columns[i].kind;
    const tone = debtCellTone(table, row, i);
    const style = tone ? { ...bodyStyle(kind), fill: TONE_FILL[tone] } : bodyStyle(kind);
    if (v === null) return { value: '', style };
    if (kind === 'money' || kind === 'index' || kind === 'group' || kind === 'count' || kind === 'percent') {
      return typeof v === 'number' ? { value: v, numeric: true, style } : { value: v, style };
    }
    // Mã KH giữ dạng chữ để không mất số 0 đầu; ngày ghi dd/mm/yyyy.
    return { value: formatDebtCell(kind, v, String), style };
  }));
  const span = totalLabelSpan(table);
  const totals: XlsxCell[] = table.totals.map((v, i) => {
    if (i === 0) return { value: 'TỔNG CỘNG', style: ST_TOTAL.label };
    if (typeof v === 'number') {
      const numFmt = table.columns[i].kind === 'percent' ? '0.00%' : table.columns[i].kind === 'count' ? '#,##0' : NUM_FMT_ACCOUNTING;
      return { value: v, numeric: true, style: { ...ST_TOTAL.money, numFmt } };
    }
    return { value: '', style: ST_TOTAL.blank };
  });
  const rows = [titleRow, header, ...body, totals];
  const totalRowNo = rows.length;
  return {
    name: sheetName,
    rows,
    colWidths: table.columns.map(c => COL_WIDTH[c.kind]),
    merges: [`A1:${last}1`, ...customerMerges, ...(span > 1 ? [`A${totalRowNo}:${columnLetter(span - 1)}${totalRowNo}`] : [])],
    rowHeights: { 1: 26, 2: 42 },
  };
}

/** Một workbook, mỗi phần một sheet. */
export function buildDebtReportWorkbook(sections: DebtExportSection[]): Uint8Array {
  return buildMultiSheetXlsx(sections.map(sectionSheet));
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ALIGN: Record<DebtColKind, string> = { index: 'c', code: 'c', text: 'l', group: 'c', money: 'r', date: 'c', count: 'r', percent: 'r' };

/** Tỷ trọng bề rộng cột trên khổ A4 ngang; quy về phần trăm theo tổng các cột của bảng. */
const PRINT_WEIGHT: Record<DebtColKind, number> = { index: 3.5, code: 8, text: 17, group: 7.5, money: 11, date: 7, count: 6, percent: 8 };

function colgroup(table: DebtTable): string {
  const total = table.columns.reduce((s, c) => s + PRINT_WEIGHT[c.kind], 0);
  return `<colgroup>${table.columns.map(c => `<col style="width:${((PRINT_WEIGHT[c.kind] / total) * 100).toFixed(2)}%" />`).join('')}</colgroup>`;
}

function sectionHtml({ title, table }: DebtExportSection, formatNumber: (n: number) => string): string {
  const head = table.columns.map(c => `<th>${esc(c.header)}</th>`).join('');
  const body = table.rows.length === 0
    ? `<tr><td colspan="${table.columns.length}" class="c empty">Không có dòng nào.</td></tr>`
    : table.rows.map((row, r) => `<tr>${row.map((v, i) => {
      const height = debtCellRowSpan(table, r, i);
      if (!height) return '';
      const merge = height > 1 ? ` rowspan="${height}"` : '';
      const kind = table.columns[i].kind;
      const tone = debtCellTone(table, row, i);
      return `<td${merge} class="${ALIGN[kind]}${tone ? ` t-${tone}` : ''}">${esc(formatDebtCell(kind, v, formatNumber))}</td>`;
    }).join('')}</tr>`).join('');
  const span = totalLabelSpan(table);
  const totalCells = table.totals.slice(span).map((v, i) => {
    const kind = table.columns[span + i].kind;
    return `<td class="${ALIGN[kind]}">${typeof v === 'number' ? esc(formatDebtCell(kind, v, formatNumber)) : ''}</td>`;
  }).join('');
  return `<section>
  <h1>${esc(title)}</h1>
  <table>${colgroup(table)}
    <thead><tr>${head}</tr></thead>
    <tbody>${body}<tr class="total"><td colspan="${span}" class="c">TỔNG CỘNG</td>${totalCells}</tr></tbody>
  </table>
</section>`;
}

/** Bản in A4 ngang (bảng 10–11 cột chật trên khổ dọc), mỗi phần sang trang mới. */
export function buildDebtReportPrintHtml(sections: DebtExportSection[], formatNumber: (n: number) => string): string {
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title></title>
<style>
  @page { size: A4 landscape; margin: 12mm 15mm; }
  * { box-sizing: border-box; }
  body { font-family: "Times New Roman", Times, serif; color: #000; margin: 0; font-size: 8.5pt; }
  h1 { font-size: 12pt; text-align: center; margin: 0 0 8px; text-transform: uppercase; }
  section + section { page-break-before: always; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td.l { overflow-wrap: anywhere; }
  th, td { border: 1px solid #000; padding: 2px 3px; vertical-align: middle; }
  th { font-weight: bold; text-align: center; background: #f2f2f2; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  td.r { text-align: right; white-space: nowrap; }
  td.c { text-align: center; white-space: nowrap; }
  td.l { text-align: left; }
  tr.total td { font-weight: bold; background: #f2f2f2; }
  .empty { font-style: italic; }
  td.t-higherGroup, td.t-addition { background: #fde2e1; }
  td.t-provision { background: #fef3c7; }
  td.t-release { background: #dcfce7; }
  td[class*="t-"] { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
</style>
</head>
<body>
${sections.map(s => sectionHtml(s, formatNumber)).join('\n')}
</body>
</html>`;
}
