import { createWorker, OEM, type Worker } from 'tesseract.js';
import { getDocument, type PDFPageProxy } from 'pdfjs-dist';
import type { PdfPageIndex } from './pdfLayout';

const paths = import.meta.env.DEV ? {
  workerPath: '/node_modules/tesseract.js/dist/worker.min.js',
  corePath: '/node_modules/tesseract.js-core/',
  langPath: '/node_modules/@tesseract.js-data/vie/4.0.0_best_int',
} : {
  workerPath: '/ocr/worker.min.js',
  corePath: '/ocr/',
  langPath: '/ocr',
};

async function recognize(page: PDFPageProxy, worker: Worker) {
  const canvas = document.createElement('canvas');
  try {
    const { width, height } = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(2.5, 2000 / Math.max(width, height)) });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise;
    const { data } = await worker.recognize(canvas);
    return { text: data.text.trim(), confidence: data.confidence };
  } finally {
    canvas.width = canvas.height = 0;
    page.cleanup();
  }
}

export async function scanForSearch(bytes: Uint8Array<ArrayBuffer>, pages: PdfPageIndex[]) {
  const result = pages.slice();
  const task = getDocument({ data: bytes, useSystemFonts: true });
  const timeout = AbortSignal.timeout(60000);
  const pending = createWorker('vie', OEM.LSTM_ONLY, {
    ...paths, workerBlobURL: false, cacheMethod: 'none',
    errorHandler: () => console.warn('Không đọc được bản scan, giữ trang PDF gốc.'),
  });
  const stopped = new Promise<never>((_, reject) => timeout.addEventListener('abort', () => reject(timeout.reason)));
  try {
    const [doc, worker] = await Promise.race([Promise.all([task.promise, pending]), stopped]);
    for (const [i, page] of pages.entries()) {
      if (!page.scan) continue;
      const scan = await Promise.race([recognize(await doc.getPage(i + 1), worker), stopped]);
      if (scan.text) {
        result[i] = {
          ...page,
          text: [page.text, scan.text].filter(Boolean).join('\n'),
          searchable: scan.confidence >= 85 && scan.text.length >= 40,
        };
      }
    }
  } catch {
    return result;
  } finally {
    void pending.then(worker => worker.terminate()).catch(() => undefined);
    await task.destroy();
  }
  return result;
}
