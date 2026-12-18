import { afterEach, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { compressScan } from '../compressScan';

const destroy = vi.hoisted(() => vi.fn());
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({
    destroy,
    promise: Promise.resolve({
      numPages: 3,
      getPage: async (n: number) => ({
        getViewport: () => ({ width: 100 + n, height: 200 }),
        render: () => ({ promise: Promise.resolve() }),
        cleanup: vi.fn(),
      }),
    }),
  }),
}));

afterEach(() => vi.unstubAllGlobals());

it('thử lại nguyên tệp khi vượt ngân sách và không gửi thiếu trang', async () => {
  const jpeg = btoa(String.fromCharCode(255,216,255,192,0,11,8,0,1,0,1,1,1,17,0,255,217));
  const encode = vi.fn().mockReturnValueOnce('x'.repeat(12000)).mockReturnValue(jpeg);
  vi.stubGlobal('document', { createElement: () => ({ toDataURL: encode }) });
  const data = await compressScan(new Uint8Array(), 10000);
  expect(data.length).toBeLessThanOrEqual(10000);
  expect((await PDFDocument.load(data)).getPages().map(p => p.getWidth())).toEqual([101,102,103]);
  expect(encode).toHaveBeenCalledTimes(4);
  await expect(compressScan(new Uint8Array(), 10)).rejects.toThrow(/vượt giới hạn/);
  expect(destroy).toHaveBeenCalledTimes(2);
});
