import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument } from 'pdf-lib';

GlobalWorkerOptions.workerSrc = workerUrl;

export async function compressScan(bytes: Uint8Array<ArrayBuffer>, budget: number) {
  const task = getDocument({ data: bytes, useSystemFonts: true });
  try {
    const source = await task.promise;
    for (const [dpi, quality] of [[150, 0.8], [125, 0.72], [100, 0.65]]) {
      const output = await PDFDocument.create();
      let size = 0;
      for (let n = 1; n <= source.numPages; n++) {
        const page = await source.getPage(n);
        const canvas = document.createElement('canvas');
        try {
          const { width, height } = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: Math.min(dpi / 72, 2600 / Math.max(width, height)) });
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, viewport }).promise;
          const jpeg = canvas.toDataURL('image/jpeg', quality);
          size += jpeg.length;
          if (size > budget) break;
          const image = await output.embedJpg(jpeg);
          output.addPage([width, height]).drawImage(image, { width, height });
        } finally {
          canvas.width = canvas.height = 0;
          page.cleanup();
        }
      }
      if (output.getPageCount() !== source.numPages) continue;
      const data = await output.saveAsBase64();
      if (data.length <= budget) return data;
    }
    throw new Error('PDF vẫn vượt giới hạn sau khi nén. Hãy chia tệp thành các phần nhỏ hơn.');
  } finally {
    await task.destroy();
  }
}
