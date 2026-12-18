import { downloadBytes } from '../download';

export async function saveCanvas(canvas: HTMLCanvasElement, name: string, format: 'png' | 'pdf') {
  const image = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob =>
    blob ? resolve(blob) : reject(new Error('Không thể tạo ảnh PNG.')), 'image/png'));
  const bytes = new Uint8Array(await image.arrayBuffer());
  if (format === 'png') return downloadBytes(bytes, name + '.png', 'image/png');
  const { PDFDocument, PageSizes } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const [w,h] = PageSizes.A4;
  const page = doc.addPage(canvas.width > canvas.height ? [h,w] : [w,h]);
  const png = await doc.embedPng(bytes);
  const margin = 12 * 72 / 25.4;
  const size = png.scaleToFit(page.getWidth() - margin * 2, page.getHeight() - margin * 2);
  page.drawImage(png, { ...size, x: (page.getWidth() - size.width) / 2, y: (page.getHeight() - size.height) / 2 });
  downloadBytes(await doc.save(), name + '.pdf', 'application/pdf');
}
