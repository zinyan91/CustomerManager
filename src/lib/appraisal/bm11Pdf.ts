import {spacePdfParagraphs} from '../docsPdfSpacing';
import {readSpacing} from '../docsSpacingStore';
import type {FormValues,TemplateMap} from '../../types/appraisal';
import {readDocsFont} from '../docsFontStore';
import {bm11Definition} from './bm11PdfDefinition';
import {pdfEngine} from './bm11PdfFonts';
import {filledTemplate} from './filledTemplate';

export async function exportBM11(map:TemplateMap,values:FormValues){
  const font=readDocsFont();
  const [{engine,family},{zip,xml}]=await Promise.all([pdfEngine(font),filledTemplate(map,values)]);
  const [footer,logo]=await Promise.all([zip.file('word/footer2.xml')!.async('string'),zip.file('word/media/image2.png')!.async('base64')]);
  const definition=bm11Definition(xml,footer,'data:image/png;base64,'+logo,values,!map.fields.some(f=>f.id==='9.0'),family);
  return new Uint8Array(await engine.createPdf(spacePdfParagraphs(definition,readSpacing())).getBuffer());
}
