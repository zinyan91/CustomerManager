// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { printHtmlDoc } from '../printHtmlDoc';

it('chờ phông chữ và giữ khung A4 đến khi in xong', async () => {
  const title = document.title;
  let resolve!: () => void;
  const ready = new Promise<void>(done => { resolve = done; });
  expect(printHtmlDoc('<p>Giấy đề nghị</p>', 'BM01')).toBe(true);
  const frame = document.querySelector('iframe')!;
  const win = frame.contentWindow!;
  const print = vi.spyOn(win, 'print').mockImplementation(() => {});
  vi.spyOn(win, 'focus').mockImplementation(() => {});
  Object.defineProperty(win.document, 'fonts', {value: {ready}});
  win.dispatchEvent(new Event('load'));
  await Promise.resolve();
  expect(print).not.toHaveBeenCalled();
  expect(frame.style.width).toBe('210mm');
  expect(frame.style.height).toBe('297mm');
  resolve();
  await ready;
  expect(print).toHaveBeenCalledTimes(1);
  expect(win.document.body.textContent).toContain('Giấy đề nghị');
  win.dispatchEvent(new Event('afterprint'));
  expect(frame.isConnected).toBe(false);
  expect(document.title).toBe(title);
});
