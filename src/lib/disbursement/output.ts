import type { DossierCommon } from '../dossier';
import type { Data } from './draft';
import { documentsFor, bases } from './draft';
import { fmtDate } from '../utils';
import { htmlToDocx, MIME_DOCX } from '../docxWriter';
import { formatWordBytes } from '../docsWordFont';
import { readDocsFont } from '../docsFontStore';
import { downloadBytes } from '../download';
import { MIME_XLSX } from '../xlsxWriter';

export type DrawTemplates = Record<string, {
  label: string;
  filename?: string;
  buildHtml: (common: DossierCommon, specific: Record<string, never>) => string;
  buildXlsx?: (common: DossierCommon, specific: Record<string, never>) => Uint8Array;
}>;

export type Output = 'preview' | 'print' | 'pdf' | 'word' | 'excel';
export const fileName = (data: Data) =>
  'Hồ sơ giải ngân - ' + (data.common.partyA.name.trim() || 'Bản nháp').replace(/[\\/:*?"<>|]/g, '-');
export function documents(data: Data, ids: string[], templates: DrawTemplates) {
  const common: DossierCommon = JSON.parse(
    JSON.stringify(data.common, (_, v) =>
      typeof v === 'string' ? v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') : v,
    ),
  );
  for (const party of [common.partyA, common.partyB]) {
    if (party.cccdDate) party.cccdDate = fmtDate(party.cccdDate, 'dd/mm/yyyy');
  }
  const docs = documentsFor(bases, true)
    .filter((id) => ids.includes(id))
    .map((id) => {
      const t = templates[id];
      const source =
        id === 'bang_ke' && common.contractDate
          ? { ...common, contractDate: fmtDate(common.contractDate, 'dd/mm/yyyy') }
          : common;
      let html = t.buildHtml(source, {});
      if (id.startsWith('payment_request')) {
        let index = 0;
        html = html.replace(/(\+ <strong>[^<]*:<\/strong>[^<]*<strong>[^<]*<\/strong>)/g, (line) => {
          const stage = common.stages[index++];
          if (!stage) return line;
          const date = data.dates[stage.id];
          const detail = [date && fmtDate(date, 'dd/mm/yyyy'), stage.note].filter(Boolean).join(' · ');
          return detail ? line + ' — ' + detail : line;
        });
      }
      return { id, name: t.filename ?? t.label, html };
    });
  if (!docs.length) throw Error('Chọn ít nhất một chứng từ.');
  return docs;
}

export async function output(data: Data, action: Output, templates: DrawTemplates, ids = data.selected) {
  const docs = documents(data, ids, templates);
  const name = docs.length === 1 ? docs[0].name : fileName(data);
  if (action === 'excel') {
    downloadBytes(
      templates.bang_ke.buildXlsx!(
        {
          ...data.common,
          contractDate: data.common.contractDate ? fmtDate(data.common.contractDate, 'dd/mm/yyyy') : '',
        },
        {},
      ),
      name + '.xlsx',
      MIME_XLSX,
    );
    return;
  }
  if (action === 'word') {
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    for (const doc of docs) {
      const html = new DOMParser().parseFromString(doc.html, 'text/html').body.innerHTML;
      const bytes = await formatWordBytes(htmlToDocx(html), readDocsFont());
      if (docs.length === 1) {
        downloadBytes(bytes, name + '.docx', MIME_DOCX);
        return;
      }
      zip.file(doc.name + '.docx', bytes);
    }
    downloadBytes(await zip.generateAsync({ type: 'uint8array' }), name + '.zip', 'application/zip');
    return;
  }
  const { drawPdf } = await import('./pdf');
  const bytes = await drawPdf(docs);
  if (action === 'pdf') downloadBytes(bytes, name + '.pdf', 'application/pdf');
  else return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}
