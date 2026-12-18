// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { createDraft, patchDraft, bases } from './draft';
import { drawPdf } from './pdf';
import { TEMPLATE_BY_ID } from '../../components/documents/registry/templates';
import { documents, output } from './output';
import { downloadBytes } from '../download';

vi.mock('../download', () => ({ downloadBytes: vi.fn() }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('ghép năm chứng từ, giữ chữ tiếng Việt và tải năm tệp Word trong ZIP', async () => {
  vi.stubEnv('MODE', 'docs');
  vi.stubGlobal('localStorage', { getItem: () => 'roboto' });
  vi.stubGlobal('fetch', async (url: string) => {
    const file = url.split('/').pop()!.split('?')[0];
    const path = file.startsWith('Roboto_')
      ? '@expo-google-fonts/roboto/' + file.slice(7, -4) + '/'
      : 'dejavu-fonts-ttf/ttf/';
    const bytes = readFileSync('node_modules/' + path + file);
    return { ok: true, arrayBuffer: async () => bytes };
  });
  const { payload: p } = createDraft(bases, true);
  const data = patchDraft(p, {
    partyA: { ...p.common.partyA, name: 'Nguyễn Văn An', address: 'Hà Nội' },
    partyB: { ...p.common.partyB, name: 'Lê Thị Hoa', address: 'Huế' },
    contractDate: '2026-12-17',
    bank: { name: 'ACB', branch: 'Hà Nội', owner: 'Lê Thị Hoa', accNo: '0123456789' },
    items: [{ id: '1', name: 'Xi măng', unit: 'Bao', quantity: 500, price: 85000 }],
    disbursementAmount: '40000000',
  });
  data.common.stages[1].note = 'Đợt giao hàng';
  data.dates[data.common.stages[1].id] = '2026-12-18';
  const docs = documents(data, data.selected, TEMPLATE_BY_ID);
  expect(docs.find((d) => d.id === 'bang_ke')?.html).toContain('17/12/2026');
  const bytes = await drawPdf(docs);
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: bytes, useSystemFonts: false });
  try {
    const pdf = await task.promise;
    expect(pdf.numPages).toBeGreaterThanOrEqual(5);
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const items = await (await pdf.getPage(i)).getTextContent();
      pages.push(
        items.items
          .map((x) => ('str' in x ? x.str : ''))
          .join('')
          .replace(/\s/g, ''),
      );
    }
    const full = pages.join('');
    for (const text of ['Ximăng', 'NguyễnVănAn', 'Đợtgiaohàng', '18/12/2026', 'GIẤYCAMKẾT', 'BẢNGKÊ', 'HỢPĐỒNG'])
      expect(full.includes(text), text).toBe(true);
    expect(full.match(/GIẤYĐỀNGHỊTHANHTOÁN/g)).toHaveLength(2);
  } finally {
    await task.destroy();
  }
  await output(data, 'word', TEMPLATE_BY_ID);
  const zip = await JSZip.loadAsync(vi.mocked(downloadBytes).mock.calls[0][0]);
  expect(zip.file(/\.docx$/)).toHaveLength(5);
  for (const f of zip.file(/\.docx$/)) {
    const word = await JSZip.loadAsync(await f.async('uint8array'));
    const xml = await word.file('word/document.xml')!.async('string');
    expect(xml.includes('Hoa'), f.name).toBe(true);
  }
}, 25000);
