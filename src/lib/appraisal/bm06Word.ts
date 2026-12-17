import { loansFrom } from './bm06';

export function fillLoans(xml: string, raw?: string) {
  const loans = loansFrom(raw);
  if (!loans.length) return xml;
  const position = [...xml.matchAll(/<w:p(?=[ />])/g)][51].index;
  const start = xml.lastIndexOf('<w:tr ', position);
  const rows = [...xml.slice(start, xml.indexOf('</w:tbl>', start)).matchAll(/<w:tr [^>]*>.*?<\/w:tr>/gs)].slice(0,3);
  if (rows.length !== 3) throw Error('Không tìm thấy bảng khoản cấp tín dụng');
  const body = Array.from({length: Math.max(3, loans.length)}, (_, i) => {
    const loan = loans[i];
    const row = rows[i] ?? rows[0];
    if (!loan) return row[0];
    const cells = [loan.kind, loan.currency, loan.limit, loan.balance];
    let j = 0;
    return row[0].replace(/ w14:(?:paraId|textId)="[^"]+"/g, '').replace(/<\/w:p>/g, () => {
      const text = cells[j++].replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
      return '<w:r><w:rPr><w:rFonts w:ascii="Arial Unicode MS" w:hAnsi="Arial Unicode MS"/><w:sz w:val="20"/></w:rPr><w:t>' + text + '</w:t></w:r></w:p>';
    });
  }).join('');
  return xml.slice(0,start) + body + xml.slice(start + rows[2].index + rows[2][0].length);
}
