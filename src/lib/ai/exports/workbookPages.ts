import { read, utils } from 'xlsx';
import { escapeXml } from '../../ooxml';
import { formatDecimalWith, formatPercentWith, loadFormatSettings } from '../../formatSettings';
import { A4_PORTRAIT_PX, renderHtmlToPngBlob } from '../../htmlToPng';

const styles = `
.rate-sheet-root{font:13px/1.3 Arial,sans-serif;color:#152b38}
h1{font-size:17px;margin:0 0 10px}table{width:100%;border-collapse:collapse;table-layout:fixed}
th,td{padding:5px 4px;border:1px solid #b2c1c8;overflow-wrap:anywhere}
th{background:#e0edf1}th:first-child{width:20%}tr:nth-child(even){background:#f5f8f9}
td.num{text-align:right}tr.total{font-weight:bold;background:#e0edf1}`;

export function* workbookPages(bytes: Uint8Array) {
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
    const step = 8-fixed;
    for (let start = fixed; start < Math.max(width,fixed+1); start += step) {
      const cols = rows[head].map((_,i) => i).filter(i => i<fixed || (i>=start && i<start+step));
      const thead = cols.map(i => '<th>'+escapeXml(String(rows[head][i] ?? ''))+'</th>').join('');
      for (let r=head+1; r<Math.max(rows.length,head+2); r+=24) {
        const body = rows.slice(r,r+24).map((row,k) => {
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
        yield '<h1>'+escapeXml(title)+'</h1><table><thead><tr>'+thead+'</tr></thead><tbody>'+body+'</tbody></table>';
      }
    }
  }
}

export async function* workbookImages(bytes: Uint8Array) {
  for (const bodyHtml of workbookPages(bytes)) {
    yield renderHtmlToPngBlob({ styles, bodyHtml, page:A4_PORTRAIT_PX });
  }
}
