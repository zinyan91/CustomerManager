import {spacePdfParagraphs} from '../docsPdfSpacing';
import {readSpacing} from '../docsSpacingStore';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { pdfEngine } from '../appraisal/bm11PdfFonts';
import { readDocsFont } from '../docsFontStore';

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
  const center = title || el.closest('.text-center,.nation-header,.p-center,.bm04-sig td') !== null;
  if (el.matches('table')) return grid(el as HTMLTableElement);
  if (el.matches('.bm04-header'))
    return { image: el.querySelector('img')!.getAttribute('src')!, width: 115, marginBottom: 12 };
  if (el.querySelector(':scope > div,:scope > h1,:scope > p,:scope > table'))
    return { stack: Array.from(el.childNodes).filter(node=>node instanceof Element || node.textContent?.trim()).map(node=>node instanceof Element ? block(node) : node.textContent?.trim() ?? '') };
  return {
    text: [el.matches('.bm04-bullet') ? '•  ' : '', ...inline(el)],
    alignment: center ? 'center' : el.matches('.text-right,.p-right') ? 'right' : 'left',
    bold: title || el.matches('h2,.font-bold,.nation-header') || undefined,
    italics: el.matches('.font-italic') || undefined,
    fontSize: title ? 15 : el.matches('h2') ? 11.5 : 11,
    margin: [0, title ? 9 : el.matches('h2') ? 5 : 0, 0, title ? 9 : 4],
  };
}

function grid(t: HTMLTableElement): Content {
  const sign = t.matches('.sig-table,.bm04-sig');
  if (!t.rows.length) return '';
  const columns = Math.max(...Array.from(t.rows,row=>Array.from(row.cells).reduce((n,cell)=>n+cell.colSpan,0)));
  const statement = t.matches('.doc-table') && columns===10;
  const widths = sign
    ? Array.from({length:columns}, () => '*')
    : statement
      ? [49, 72, 101, 92, 108, 29, 43, 62, 72, 38]
      : columns===6 && !t.closest('.vhtt-doc') ? [27, 159, 45, 54, 77, 94] : Array.from({length:columns},()=>'*');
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
        ? Array.from(td.childNodes).filter(n=>n instanceof Element || n.textContent?.trim()).map((n): Content => {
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
    layout: sign || t.matches('.table-borderless')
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
    const footer = body.querySelector('.bm04-footer');
    footer?.remove();
    body.querySelectorAll('style,script,link').forEach(node => node.remove());
    const statement = doc.id === 'bang_ke';
    const definition: TDocumentDefinitions = {
      pageSize: 'A4',
      pageMargins: statement ? [34, 30, 34, 30] : [43, 36, 43, 36],
      ...(footer ? {
        pageMargins: [71, 57, 57, 65] as [number,number,number,number],
        footer: (page:number, total:number):Content => ({
          margin:[71,12,57,0],
          stack:[
            {canvas:[{type:'line',x1:0,y1:0,x2:467,y2:0,lineWidth:0.5}]},
            {columns:[{text:footer.firstElementChild?.textContent ?? '',italics:true,width:'*'},
              {text:'Trang '+page+'/'+total,width:65,alignment:'right'}],fontSize:9,marginTop:4}
          ]
        })
      } : {}),
      pageOrientation: statement ? 'landscape' : 'portrait',

      defaultStyle: { font: family, fontSize: 11, lineHeight: 1.18 },
      content: Array.from(body.children).map(block),
      info: { title: doc.name },
    };
    const bytes = await engine.createPdf(spacePdfParagraphs(definition,readSpacing())).getBuffer();
    if (docs.length === 1) return new Uint8Array(bytes);
    const part = await PDFDocument.load(bytes);
    for (const page of await merged.copyPages(part, part.getPageIndices())) merged.addPage(page);
  }
  return merged.save();
}
