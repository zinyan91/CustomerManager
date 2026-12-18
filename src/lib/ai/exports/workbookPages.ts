import { read, utils } from 'xlsx';
import { escapeXml } from '../../ooxml';
import { formatDecimalWith, formatPercentWith, loadFormatSettings } from '../../formatSettings';
import { A4_LANDSCAPE_PX, A4_PORTRAIT_PX, renderHtmlToPngBlob } from '../../htmlToPng';

const styles = `
.rate-sheet-root{font:13px/1.3 Arial,sans-serif;color:#152b38}
h1{font-size:17px;margin:0 0 10px}table{width:100%;border-collapse:collapse;table-layout:fixed}
th,td{padding:5px 4px;border:1px solid #b2c1c8;overflow-wrap:anywhere}
th{background:#e0edf1}th:first-child{width:19%}table.indexed th:first-child{width:4%}table.indexed th:nth-child(2){width:17%}table.kqkd th:nth-child(3){width:6%}table.wide{font-size:12px}table.wide td,table.wide th{padding:6px 3px}table.kqkd td,table.kqkd th{padding:4px 2px}table.compact{font-size:11px}table.short td,table.short th{padding-block:10px}td.num{font-variant-numeric:tabular-nums}tr:nth-child(even){background:#f5f8f9}
td.num{text-align:right}tr.total{font-weight:bold;background:#e0edf1}`;

export function* workbookLayouts(bytes: Uint8Array) {
  const book = read(bytes, { cellNF: true });
  const settings = loadFormatSettings();
  for (const name of book.SheetNames) {
    const sheet = book.Sheets[name];
    const rows = utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:null,blankrows:true});
    const head = rows.findIndex(row => row.filter(v => v != null && v !== '').length >= Math.min(3,row.length));
    if (head < 0) continue;
    const title = rows.slice(0,head).flat().filter(Boolean).join(' · ') || name;
    const width = rows[head].length;
    const fixed = name === 'KQKD' ? 3 : rows[head][0] === 'STT' ? 2 : 1;
    const kqkd = name === 'KQKD';
    const wide = kqkd || width > 7;
    const page = wide ? A4_LANDSCAPE_PX : A4_PORTRAIT_PX;
    const limit = wide ? 20 : 30;
    const count = Math.max(1,rows.length-head-1);
    const capacity = kqkd ? count : Math.ceil(count / Math.ceil(count / limit));
    const digits = rows.reduce((max,row) => Math.max(max,...row.map(v =>
      typeof v === 'number' ? Math.trunc(Math.abs(v)).toString().length : 0)), 0);
    const maxColumns = digits > 10 ? (wide ? 8 : 6) : wide ? 11 : 7;
    const groups = kqkd ? 1 : Math.max(1, Math.ceil((width - fixed) / (maxColumns - fixed)));
    const step = Math.max(1, Math.ceil((width - fixed) / groups));
    const tableWidth = kqkd ? Math.max(1009, Math.ceil(step * 72 / 0.73)) : 0;
    const sizing = tableWidth ? ' style="width:'+tableWidth+'px"' : '';
    const classes = [capacity <= 12 ? 'short' : '', step >= 10 ? 'compact' : '', wide ? 'wide' : '', fixed > 1 ? 'indexed' : '', name === 'KQKD' ? 'kqkd' : ''].join(' ');
    for (let start = fixed; start < Math.max(width,fixed+1); start += step) {
      const cols = rows[head].map((_,i) => i).filter(i => i<fixed || (i>=start && i<start+step));
      const thead = cols.map(i => '<th>'+escapeXml(String(rows[head][i] ?? ''))+'</th>').join('');
      for (let r=head+1; r<Math.max(rows.length,head+2); r+=capacity) {
        const body = rows.slice(r,r+capacity).map((row,k) => {
          const cells = cols.map(i => {
            const v = row[i];
            if (typeof v !== 'number') return '<td>'+escapeXml(String(v ?? ''))+'</td>';
            const style = sheet[utils.encode_cell({r:r+k,c:i})]?.z;
            const formatted = String(style).includes('%') ? formatPercentWith(v,settings)
              : !style || style === 'General' ? String(v) : formatDecimalWith(v,settings);
            return '<td class="num">'+formatted+'</td>';
          });
          return '<tr class="'+(row[0] === 'TỔNG CỘNG' ? 'total' : '')+'">'+cells.join('')+'</tr>';
        }).join('');
        yield { page, bodyHtml: '<h1>'+escapeXml(title)+'</h1><table class="'+classes+'"'+sizing+'><thead><tr>'+thead+'</tr></thead><tbody>'+body+'</tbody></table>' };
      }
    }
  }
}

export function* workbookPages(bytes: Uint8Array) {
  for (const layout of workbookLayouts(bytes)) yield layout.bodyHtml;
}

export async function* workbookImages(bytes: Uint8Array, trimHeight = false) {
  for (const {bodyHtml,page} of workbookLayouts(bytes)) {
    yield renderHtmlToPngBlob({ styles, bodyHtml, page, trimHeight });
  }
}
