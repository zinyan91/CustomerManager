import type { AiAttachment } from '../../types/ai';
import type { PdfPageIndex } from './pdfLayout';
import { relevantPages, searchTerms } from './pdfSelection';
import { foldSearch } from '../textFold';

interface PdfCache {
  heading: Promise<string>;
  pages: Promise<PdfPageIndex[]>;
  scanReady?: Promise<void>;
  subset?: { key: string; data: Promise<string> };
}

const cache = new WeakMap<AiAttachment, PdfCache>();

function decode(data: string) {
  const raw = atob(data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function copyPages(data: string, pages: number[]) {
  const { PDFDocument } = await import('pdf-lib');
  const source = await PDFDocument.load(decode(data), { updateMetadata: false });
  const target = await PDFDocument.create();
  for (const page of await target.copyPages(source, pages.map(n => n - 1))) target.addPage(page);
  return target.saveAsBase64();
}

export function startPdfIndex(file: AiAttachment): PdfCache | undefined {
  if (file.mimeType !== 'application/pdf' || !file.base64Data || file.textData ||
      typeof Worker === 'undefined' || !file.base64Data.startsWith('JVBER')) return;
  let entry = cache.get(file);
  if (!entry) {
    const headings: string[] = [];
    const pages = import('./pdfIndex')
      .then(m => m.indexPdf(decode(file.base64Data), text => headings.push(text)))
      .catch(() => []);
    const heading = pages.then(() => headings.join(' '));
    entry = { pages, heading };
    cache.set(file, entry);
  }
  return entry;
}

async function selectPdf(file: AiAttachment, question: string): Promise<AiAttachment[]> {
  const entry = startPdfIndex(file);
  if (!entry) return [file];
  try {
    let pages = await entry.pages;
    if (!pages.length) return [file];
    const visual = /chu ky|ky ten|dong dau|con dau|hinh anh|so do|bo cuc|dinh dang|bieu do|bang bieu|logo|ma qr|viet tay|anh scan|ban scan|hinh ve|bieu tuong/.test(foldSearch(question));
    if (!visual && pages.length > 2 && pages.some(page => page.scan) && searchTerms(question) && typeof document !== 'undefined') {
      const source = pages;
      if (!entry.scanReady) {
        const scanned = import('./pdfOcr').then(m => m.scanForSearch(decode(file.base64Data), source)).catch(() => source);
        entry.scanReady = new Promise<void>(resolve => {
          const timer = setTimeout(resolve, 15000);
          scanned.then(items => {
            clearTimeout(timer);
            entry.pages = Promise.resolve(items);
            resolve();
          });
        });
      }
      await entry.scanReady;
      pages = await entry.pages;
    }
    const selected = relevantPages(question, pages.map(page => page.text),
      pages.map(page => visual || (page.needsOriginal && !page.searchable)));
    const images = selected.filter(n => visual || pages[n - 1].needsOriginal);
    if (images.length === pages.length) return [file];
    const lines = selected.filter(n => !images.includes(n)).map(n => `[Trang ${n}]\n${pages[n - 1].text}`);
    const output: AiAttachment[] = [];
    let size = 0;
    if (images.length) {
      const key = images.join(', ');
      if (entry.subset?.key !== key) entry.subset = { key, data: copyPages(file.base64Data, images) };
      const data = await entry.subset.data;
      lines.push(`Các trang trong PDF đính kèm lần lượt là trang ${key} của bản gốc.`);
      output.push({ ...file, base64Data: data });
      size = data.length;
    }
    const textData = [`Tệp gốc có ${pages.length} trang. Chỉ trả lời theo các trang được cung cấp.`, ...lines].join('\n');
    if (size + new TextEncoder().encode(textData).length >= file.base64Data.length) return [file];
    return [{ ...file, base64Data: '', textData }, ...output];
  } catch {
    return [file];
  }
}

export async function preparePdf(file: AiAttachment, question: string) {
  const parts = await selectPdf(file, question);
  if (file.mimeType !== 'application/pdf') return parts;
  const budget = 12 * 1024 * 1024 - parts.reduce((n, p) => n + new TextEncoder().encode(p.textData ?? '').length, 0);
  for (const [i, part] of parts.entries()) {
    if (!part.base64Data || part.base64Data.length <= budget) continue;
    const { compressScan } = await import('./compressScan');
    const base64Data = await compressScan(decode(part.base64Data), budget);
    parts[i] = { ...part, base64Data };
  }
  return parts;
}

export async function prepareAttachments(files: AiAttachment[], question: string) {
  const output: AiAttachment[] = [];
  for (const file of files) output.push(...await preparePdf(file, question));
  return output;
}
