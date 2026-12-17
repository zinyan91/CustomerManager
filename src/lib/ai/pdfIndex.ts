import { getDocument, GlobalWorkerOptions, OPS, PDFWorker } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

const worker = new PDFWorker();

export async function indexPdf(bytes: Uint8Array<ArrayBuffer>, onHeading?: (text: string) => void) {
  const task = getDocument({ data: bytes, worker, useSystemFonts: true });
  try {
    const doc = await task.promise;
    if (doc.numPages > 300) throw new Error('PDF quá dài để lập chỉ mục.');
    const pages: string[] = [];
    let length = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const text = content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
      const readable = text.length >= 40 && !/[\uFFFD\uE000-\uF8FF]/.test(text);
      if (n <= 3 && readable) onHeading?.(text.slice(0, 4000));
      const hasImage = readable && (await page.getOperatorList()).fnArray.some(op =>
        op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject || op === OPS.paintImageMaskXObject);
      pages.push(readable && !hasImage ? text : '');
      page.cleanup();
      length += text.length;
      if (length > 2_000_000) throw new Error('PDF vượt giới hạn văn bản.');
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
