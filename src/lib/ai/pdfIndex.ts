import { getDocument, GlobalWorkerOptions, OPS, PDFWorker, Util } from 'pdfjs-dist';
import { pdfLayout, type PdfPageIndex } from './pdfLayout';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

let worker: PDFWorker | undefined;

async function needsImage(page: import('pdfjs-dist').PDFPageProxy) {
  const { fnArray, argsArray } = await page.getOperatorList();
  const viewport = page.getViewport({ scale: 1 });
  let matrix = viewport.transform;
  const stack: number[][] = [];
  let images = 0;
  for (const [i, op] of fnArray.entries()) {
    if (op === OPS.save) stack.push(matrix);
    if (op === OPS.restore) matrix = stack.pop() ?? viewport.transform;
    if (op === OPS.transform) matrix = Util.transform(matrix, argsArray[i]);
    if (op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject) {
      const [a, b, c, d, x, y] = matrix;
      const w = Math.abs(a) + Math.abs(c);
      const h = Math.abs(b) + Math.abs(d);
      if (++images > 1 || stack.length === 0 || w <= 0 || h <= 0 ||
          w > viewport.width * 0.24 || h > viewport.height * 0.1 ||
          x < 0 || y + Math.max(0, b) + Math.max(0, d) > viewport.height * 0.15) return true;
    }
    if (op === OPS.paintImageMaskXObject || op === OPS.paintImageXObjectRepeat ||
        op === OPS.paintInlineImageXObjectGroup || op === OPS.paintImageMaskXObjectGroup ||
        op === OPS.paintImageMaskXObjectRepeat || op === OPS.paintFormXObjectBegin) return true;
  }
  return false;
}

export async function indexPdf(bytes: Uint8Array<ArrayBuffer>, onHeading?: (text: string) => void) {
  worker ??= new PDFWorker();
  const task = getDocument({ data: bytes, worker, useSystemFonts: true });
  try {
    const doc = await task.promise;
    if (doc.numPages > 300) throw new Error('PDF quá dài để lập chỉ mục.');
    const pages: PdfPageIndex[] = [];
    let length = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      try {
        const content = await page.getTextContent();
        const { text, uncertain } = pdfLayout(content.items.filter(item => 'str' in item));
        const readable = text.length >= 40 && !/[\uFFFD\uE000-\uF8FF]/.test(text);
        if (n <= 3 && readable) onHeading?.(text.slice(0, 4000));
        const searchable = readable && page.rotate === 0 && !await needsImage(page);
        pages.push({ text, needsOriginal: uncertain || !searchable, scan: !readable, searchable });
        length += text.length;
      } catch {
        pages.push({ text: '', needsOriginal: true });
      } finally {
        page.cleanup();
      }
      if (length > 2_000_000) throw new Error('PDF vượt giới hạn văn bản.');
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
