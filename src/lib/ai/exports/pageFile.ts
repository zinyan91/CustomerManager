import { zipStore } from '../../ooxml';
import { MIME_XLSX } from '../../xlsxWriter';

export interface FelixFile {
  filename: string;
  blob: Blob;
  print?: boolean;
}

export function excelFile(book: { name: string; bytes: Uint8Array }): FelixFile {
  return { filename: book.name + '.xlsx', blob: new Blob([new Uint8Array(book.bytes)], {type:MIME_XLSX}) };
}

export async function pageFile(name: string, format: string, pages: AsyncIterable<Blob> | Blob[], landscape: boolean | 'auto' = false): Promise<FelixFile> {
  if (format === 'png') {
    const images = [];
    for await (const image of pages) images.push(image);
    if (!images.length) throw new Error('Không có trang để xuất ảnh.');
    if (images.length === 1) return { filename:name+'.png', blob:images[0] };
    const entries = await Promise.all(images.map(async (image,i) => ({
      name: 'Trang_'+String(i+1).padStart(3,'0')+'.png', data:new Uint8Array(await image.arrayBuffer()),
    })));
    return { filename:name+'.zip', blob:new Blob([new Uint8Array(zipStore(entries))],{type:'application/zip'}) };
  }
  const { PDFDocument, PageSizes } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  const [w,h] = PageSizes.A4;
  for await (const image of pages) {
    const png = await pdf.embedPng(await image.arrayBuffer());
    const wide = landscape === 'auto' ? png.width > png.height : landscape;
    const page = pdf.addPage(wide ? [h,w] : [w,h]);
    page.drawImage(png, { width:page.getWidth(),height:page.getHeight() });
    await png.embed();
  }
  if (!pdf.getPageCount()) throw new Error('Không có trang để xuất PDF.');
  return { filename:name+'.pdf', blob:new Blob([new Uint8Array(await pdf.save())], {type:'application/pdf'}), print:format === 'in' };
}
