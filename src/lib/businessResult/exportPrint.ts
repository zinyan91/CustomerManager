import type { KqkdSheet } from '../../types/businessResult';
import { escapeHtml } from '../blog/markdown';
import { detailColumns } from './comparison';
import { reportingSheet } from './reportedProfit';
import { cellValue, formatKqkdNumber, rowNumbers, visibleRows } from './sheet';

const formatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const columnsPerPage = 5;

export function buildKqkdPrintHtml(sheet: KqkdSheet): string {
  sheet = reportingSheet(sheet);
  const details = detailColumns(sheet);
  const rows = visibleRows(sheet);
  const numbers = rowNumbers(sheet);
  const pages = Array.from({ length: Math.max(1, Math.ceil(details.length / columnsPerPage)) }, (_, page) => {
    const columns = details.slice(page * columnsPerPage, (page + 1) * columnsPerPage);
    return `<section>
      <h1>${escapeHtml(sheet.title)}</h1>
      <p>${escapeHtml(sheet.subtitle)}</p>
      <p class="unit">${escapeHtml(sheet.unitNote)}</p>
      <table>
        <thead><tr><th class="index">STT</th><th class="indicator">CHỈ TIÊU</th><th class="unit-col">ĐVT</th>
          ${columns.map(column => `<th>${escapeHtml(column.label)}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(row => `<tr class="${row.sub ? 'sub' : 'main'}">
          <td class="center">${numbers.get(row.id) ?? ''}</td>
          <td>${escapeHtml(row.sub ? `+ ${row.label}` : row.label)}</td>
          <td class="center">${escapeHtml(row.unit)}</td>
          ${columns.map(column => `<td class="number">${formatKqkdNumber(cellValue(sheet, row, column), formatter.format)}</td>`).join('')}
        </tr>`).join('')}</tbody>
      </table>
    </section>`;
  });
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title></title>
    <style>
      @page { size: A4 portrait; margin: 12mm 15mm; }
      body { font: 10pt "Times New Roman", Times, serif; margin: 0; color: #000; }
      h1 { text-align: center; font-size: 13pt; margin: 0 0 4pt; }
      p { margin: 3pt 0; }
      .unit { text-align: right; font-style: italic; }
      table { width: 100%; border-collapse: collapse; table-layout: fixed; }
      thead { display: table-header-group; }
      th, td { border: 1px solid #000; padding: 3pt; overflow-wrap: anywhere; }
      th { background: #f2f2f2; }
      tr { break-inside: avoid; }
      section + section { break-before: page; }
      .index { width: 6%; }
      .indicator { width: 25%; }
      .unit-col { width: 10%; }
      .center { text-align: center; }
      .number { text-align: right; }
      .main td:nth-child(2) { font-weight: bold; }
      .sub { font-style: italic; }
    </style></head><body>${pages.join('')}</body></html>`;
}
