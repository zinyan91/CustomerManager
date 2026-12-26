import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { PDFDocument, degrees } from 'pdf-lib';
import { createCanvas, type Canvas } from '@napi-rs/canvas';
import { pdfLayout } from '../pdfLayout';
import { relevantPages } from '../pdfSelection';
import { indexPdf } from '../pdfIndex';
import { preparePdf } from '../pdfAttachments';

vi.mock('pdfjs-dist', async () => {
  const api = await import('pdfjs-dist/legacy/build/pdf.mjs');
  await vi.importActual('pdfjs-dist/legacy/build/pdf.worker.mjs');
  return api;
});

vi.mock('tesseract.js', async () => {
  const engine = await vi.importActual<typeof import('tesseract.js')>('tesseract.js');
  return {
    OEM: engine.OEM,
    createWorker: async (lang: string) => {
      const worker = await engine.createWorker(lang, engine.OEM.LSTM_ONLY, {
        langPath: 'node_modules/@tesseract.js-data/vie/4.0.0_best_int', cacheMethod: 'none',
      });
      return {
        recognize: (canvas: Canvas) => worker.recognize(canvas.toBuffer('image/png')),
        terminate: () => worker.terminate(),
      };
    },
  };
});

function fragment(str: string, x: number, y: number) {
  return { str, transform: [10, 0, 0, 10, x, y], width: str.length * 5, height: 10 };
}

it('ghép chữ rời đúng dấu khi BM09 có chữ nghiêng ở chân trang', async () => {
  const bytes = readFileSync(new URL('../../../../apps/standalone/appraisal/BM09.pdf', import.meta.url));
  const pages = await indexPdf(new Uint8Array(bytes));
  expect(pages).toHaveLength(4);
  expect(pages[0].text).toContain('TỜ TRÌNH CHỦ TRƯƠNG CẤP TÍN DỤNG');
  expect(pages[0].text).toContain('Số tiền vay:');
  expect(pages[1].text).toContain('NGUỒN TRẢ NỢ');
  expect(pages[0]).toMatchObject({ needsOriginal: true, searchable: true });
  vi.stubGlobal('Worker', class {});
  try {
    const file = { id: 'BM09', name: 'BM09.pdf', mimeType: 'application/pdf', size: bytes.length, base64Data: bytes.toString('base64') };
    const [label, subset] = await preparePdf(file, 'Tìm “NGUỒN TRẢ NỢ”');
    expect(label.textData).toContain('trang 1, 2, 3 của bản gốc');
    expect((await PDFDocument.load(subset.base64Data)).getPageCount()).toBe(3);
    expect(await preparePdf(file, 'Tóm tắt toàn bộ')).toEqual([file]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('giữ ô trống và số 0 khi các ô xuất hiện trái thứ tự', () => {
  const layout = pdfLayout([
    fragment('0', 300, 80), fragment('2025', 300, 100), fragment('2024', 200, 100),
    fragment('Chỉ tiêu', 10, 100), fragment('Lợi nhuận', 10, 80),
  ]);
  expect(layout.text).toBe('| Chỉ tiêu | 2024 | 2025 |\n| --- | --- | --- |\n| Lợi nhuận |  | 0 |');
  expect(layout.uncertain).toBe(true);
});

it('tìm trong bản scan tiếng Việt bằng OCR và luôn giữ bản gốc để đọc số', async () => {
  const canvas = createCanvas(1250, 450);
  const context = canvas.getContext('2d');
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = 'black';
  context.font = '42px Arial';
  context.fillText('Tài sản bảo đảm của khách hàng', 50, 80);
  context.fillText('Giá trị tài sản 1.250.000.000 đồng', 50, 155);
  const doc = await PDFDocument.create();
  const image = await doc.embedPng(canvas.toBuffer('image/png'));
  doc.addPage([500, 180]).drawImage(image, { width: 500, height: 180 });
  const bytes = new Uint8Array(await doc.save());
  await indexPdf(new Uint8Array(bytes));
  const { scanForSearch } = await import('../pdfOcr');
  vi.stubGlobal('document', { createElement: () => createCanvas(1, 1) });
  try {
    const [page] = await scanForSearch(bytes, [{ text: '', scan: true, needsOriginal: true }]);
    expect(page.searchable).toBe(true);
    expect(page.needsOriginal).toBe(true);
    expect(page.text).toContain('1.250.000.000');
    expect(page.text).toContain('Tài sản bảo đảm');
  } finally {
    vi.unstubAllGlobals();
  }
}, 20000);

it('mở rộng từ viết tắt, giữ trang scan và không mở rộng cụm trích dẫn', () => {
  const pages = ['a', 'TSBĐ', 'b', 'c', 'd', 'tài sản bảo đảm', 'e', 'f', 'ảnh'];
  expect(relevantPages('Tìm thông tin tài sản bảo đảm', pages, pages.map(p => p === 'ảnh'))).toEqual([1,2,3,5,6,7,9]);
  expect(relevantPages('Tìm “tài sản bảo đảm”', pages)).toEqual([5,6,7]);
});

it('đọc PDF có logo, bảng, ảnh toàn trang và trang xoay bằng PDF.js', async () => {
  const doc = await PDFDocument.create();
  const image = await doc.embedPng('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=');
  const first = doc.addPage([600, 800]);
  first.drawImage(image, { x: 30, y: 750, width: 40, height: 30 });
  first.drawText('Financial report for the year ended December 2025', { x: 20, y: 680, size: 12 });
  for (const [col, values] of [['Metric','Sales','Profit'],['2024','12000','800'],['2025','15000','1200']].entries()) {
    values.forEach((v, i) => first.drawText(v, { x: 20 + col * 140, y: 600 - i * 18, size: 12 }));
  }
  doc.addPage([600, 800]).drawImage(image, { width: 600, height: 800 });
  const rotated = doc.addPage([600, 800]);
  rotated.setRotation(degrees(90));
  rotated.drawText('This is a rotated page that must be retained for visual inspection.');
  const bytes = await doc.save();
  const pages = await indexPdf(new Uint8Array(bytes));
  expect(pages[0].text).toContain('| Sales | 12000 | 15000 |');
  expect(pages.map(p => p.needsOriginal)).toEqual([false, true, true]);
  vi.stubGlobal('Worker', class {});
  try {
    const file = { id: 'pdf', name: 'report.pdf', mimeType: 'application/pdf', size: bytes.length, base64Data: await doc.saveAsBase64() };
    const [table] = await preparePdf(file, 'Đọc trang 1');
    expect(table.textData).toContain('| Profit | 800 | 1200 |');
    const [label, original] = await preparePdf(file, 'Đọc logo trang 1');
    expect(label.textData).toContain('trang 1 của bản gốc');
    expect((await PDFDocument.load(original.base64Data)).getPageCount()).toBe(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
