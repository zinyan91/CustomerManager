import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { pdfEngine } from '../appraisal/bm11PdfFonts';
import { readDocsFont } from '../../hooks/useDocsFont';

function inline(el: Element): Content[] {
  return Array.from(el.childNodes).map((n): Content => {
    if (n.nodeType === 3) return (n.textContent ?? '').replace(/\s+/g, ' ');
    if (!(n instanceof Element)) return '';
    if (n.matches('br')) return '\n';
    if (n.matches('.doc-tab')) return '     ';
    return {
      text: inline(n),
      bold: n.matches('strong,b,.font-bold') || undefined,
      italics: n.matches('i,em,small,.font-italic') || undefined,
    };
  });
}
function block(el: Element): Content {
  const title = el.matches('h1,.doc-title,.bm04-title');
  const center = title || el.closest('.text-center,.nation-header') !== null;
  if (el.matches('table')) return grid(el as HTMLTableElement);
  if (el.matches('.bm04-header'))
    return { image: el.querySelector('img')!.getAttribute('src')!, width: 115, marginBottom: 12 };
  if (el.matches('.bm04-footer'))
    return {
      columns: Array.from(el.children).map((s, i) => ({
        text: s.textContent,
        width: i ? 58 : '*',
        italics: i === 0,
      })),
      fontSize: 9,
      marginTop: 18,
    };
  if (el.querySelector(':scope > div,:scope > h1,:scope > p,:scope > table'))
    return { stack: Array.from(el.children).map(block) };
  return {
    text: [el.matches('.bm04-bullet') ? '•  ' : '', ...inline(el)],
    alignment: center ? 'center' : el.matches('.text-right') ? 'right' : 'left',
    bold: title || el.matches('h2,.font-bold,.nation-header') || undefined,
    italics: el.matches('.font-italic') || undefined,
    fontSize: title ? 15 : el.matches('h2') ? 11.5 : 11,
    margin: [0, title ? 9 : el.matches('h2') ? 5 : 0, 0, title ? 9 : 4],
  };
}

function grid(t: HTMLTableElement): Content {
  const sign = t.matches('.sig-table,.bm04-sig');
  const statement = t.matches('.doc-table');
  const widths = sign
    ? Array.from(t.rows[0].cells, () => '*')
    : statement
      ? [49, 72, 101, 92, 108, 29, 43, 62, 72, 38]
      : [27, 159, 45, 54, 77, 94];
  const spans: number[] = [];
  const body = Array.from(t.rows).map((tr, r) => {
    const line: TableCell[] = [];
    let k = 0;
    while (line.length < widths.length) {
      const col = line.length;
      if (spans[col] > r) {
        line.push({});
        continue;
      }
      const td = tr.cells[k++];
      if (!td) {
        line.push({});
        continue;
      }
      const text = sign
        ? Array.from(td.childNodes).map((n): Content => {
            if (!(n instanceof HTMLElement)) return n.textContent?.trim() ?? '';
            if (n.style.height || n.matches('.sig-space')) return { text: ' ', marginBottom: 50 };
            return block(n);
          })
        : [{ text: inline(td) }];
      line.push({
        stack: text,
        colSpan: td.colSpan,
        rowSpan: td.rowSpan,
        bold: td.matches('th,.font-bold') || tr.style.fontWeight === 'bold' || undefined,
        alignment: td.matches('.text-right') ? 'right' : td.matches('th,.text-center') || sign ? 'center' : 'left',
      });
      for (let i = 0; i < td.colSpan; i++) {
        spans[col + i] = r + td.rowSpan;
        if (i) line.push({});
      }
    }
    return line;
  });
  return {
    table: { widths, body, headerRows: t.tHead?.rows.length ?? 0, dontBreakRows: true },
    layout: sign
      ? 'noBorders'
      : {
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          paddingLeft: () => 2,
          paddingRight: () => 2,
          paddingTop: () => 4,
          paddingBottom: () => 4,
        },
    fontSize: sign ? 11 : statement ? 8.5 : 9.5,
    margin: [0, sign ? 12 : 4, 0, 8],
    unbreakable: sign,
  };
}

export async function drawPdf(docs: { id: string; html: string; name: string }[]) {
  const { engine, family } = await pdfEngine(readDocsFont());
  const { PDFDocument } = await import('pdf-lib');
  const merged = await PDFDocument.create();
  for (const doc of docs) {
    const body = new DOMParser().parseFromString(doc.html, 'text/html').body;
    const statement = doc.id === 'bang_ke';
    const definition: TDocumentDefinitions = {
      pageSize: 'A4',
      pageOrientation: statement ? 'landscape' : 'portrait',
      pageMargins: statement ? [34, 30, 34, 30] : [43, 36, 43, 36],
      defaultStyle: { font: family, fontSize: 11, lineHeight: 1.18 },
      content: Array.from(body.children).map(block),
      info: { title: doc.name },
    };
    const bytes = await engine.createPdf(definition).getBuffer();
    if (docs.length === 1) return new Uint8Array(bytes);
    const part = await PDFDocument.load(bytes);
    for (const page of await merged.copyPages(part, part.getPageIndices())) merged.addPage(page);
  }
  return merged.save();
}
