import {isReport} from './reportParts';
import { readDocsFont } from '../../hooks/useDocsFont';
import { formatWordBytes } from '../docsWordFont';
import type { FormValues, TemplateMap } from '../../types/appraisal';
import { loanField } from './bm06Paint';
import { recipientWord } from './bm11';
import { layoutWord } from './soloWord';
import {filledTemplate} from './filledTemplate';

import { paintField } from './paintField';

import { downloadBytes } from '../download';

export async function exportPdf(source: Uint8Array, map: TemplateMap, values: FormValues) {
  if(isReport(map.id)){
    const {exportReport}=await import('./reportPdf');
    return exportReport(map,values);
  }
  if(map.id==='BM11'){
    const {exportBM11}=await import('./bm11Pdf');
    return exportBM11(map,values);
  }
  const font=readDocsFont();
  const { PDFDocument, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.load(source, { updateMetadata: false });
  for(const field of map.id==='BM06'?[...map.fields,loanField]:map.fields){
    const text=values[field.id]??'';
    if (!text.trim() && !field.cell?.caption) continue;
    const sheet = pdf.getPage(field.page - 1);
    const width = Math.ceil(Math.max(field.width, field.erase));
    const canvas = document.createElement('canvas');
    canvas.width = width * 4;
    const height = field === loanField ? 70 : field.cell?.height ?? 14;
    canvas.height = height * 4;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(4, 4);
    if (field.erase && !field.check) {
      const clearHeight = map.id === 'BM22' || map.id === 'BM23' ? 13.3 : 12.5;
      sheet.drawRectangle({ x:field.x, y:sheet.getHeight()-field.y-clearHeight, width:field.erase, height:clearHeight, color:rgb(1,1,1) });
    }
    paintField(ctx, { ...field,erase:0 }, text, map.id === 'BM06',font);
    const image = await pdf.embedPng(canvas.toDataURL());
    sheet.drawImage(image, { x: field.x, y: sheet.getHeight() - height - field.y, width, height });
  }
  return pdf.save();
}

const originalNames:Record<string,string>={
  BM06:'BM06_To trinh cap tin dung KHCN',
  BM07:'BM07_To trinh thay doi dieu kien cap tin dung KHCN',
  BM08:'BM08_To trinh giai trinh bo sung thong tin KHCN',
  BM09:'BM09_To trinh chu truong KHCN'
};

export async function exportForm(map: TemplateMap, type: 'pdf' | 'docx', values: FormValues, source: Uint8Array) {
  if (type === 'pdf') {
    downloadBytes(await exportPdf(source, map, values), map.id==='BM11'?'BM11_Giay de nghi kiem phuong an KHCN.pdf':(originalNames[map.id]??map.id) + '.pdf', 'application/pdf');
    return;
  }
  const {zip,xml,path}=await filledTemplate(map,values);
  zip.file(path, layoutWord(map.id==='BM11'?recipientWord(xml):xml,map.id,values));
  downloadBytes(await formatWordBytes(await zip.generateAsync({ type: 'uint8array' }),readDocsFont()), (originalNames[map.id]??map.id) + '.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
