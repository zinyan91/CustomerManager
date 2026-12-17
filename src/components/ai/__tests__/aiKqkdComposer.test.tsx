// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { defaultKqkdSheet } from '../../../lib/businessResult/seed';
import type { useAiKqkdImport } from '../../../hooks/useAiKqkdImport';
import { AiComposer } from '../AiComposer';
import { AiKqkdImportCard } from '../AiKqkdImportCard';

const exports = vi.hoisted(() => ({ download: vi.fn(), print: vi.fn(() => true) }));
vi.mock('../../../lib/xlsExport', () => ({ downloadBytes: exports.download }));
vi.mock('../../../lib/printHtmlDoc', () => ({ printHtmlDoc: exports.print }));

afterEach(cleanup);

it.each([1, 2, 4, 10])('gửi %i tệp CSV gốc sang KQKD khi ô chat trống', async (count) => {
  const onImportReports = vi.fn(async () => {});
  const onSend = vi.fn();
  render(<AiComposer onSend={onSend} onImportReports={onImportReports} onStop={vi.fn()} isStreaming={false}
    attachedDoc={null} onRemoveAttachedDoc={vi.fn()} />);
  const files = Array.from({ length: count }, (_, i) => new File(['mẫu'], `kqkd-${i}.csv`));
  const button = screen.getByTitle('Gửi tin nhắn') as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Tải văn bản, ảnh hoặc biểu mẫu lên'), { target: { files } });
  await waitFor(() => expect(button.disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: 'Tổng hợp báo cáo' }));
  await waitFor(() => expect(onImportReports).toHaveBeenCalledWith(files));
  expect(onSend).not.toHaveBeenCalled();
});

it('xuất Excel và PDF KQKD ngay từ bản xem trước trong Felix', () => {
  const sheet = defaultKqkdSheet();
  sheet.title = 'Kết quả <kinh doanh>';
  const save = vi.fn(async () => {});
  const state: ReturnType<typeof useAiKqkdImport> = {
    prepare: vi.fn(async () => undefined), save, reset: vi.fn(), saved: false, saving: false, error: '', canSave: true,
    proposal: { sheet, deposits: [], incomes: [], replaced: [], periods: [], version: null, depositReports: [], debtReports: [], disbursements: [] },
  };
  render(<AiKqkdImportCard state={state} />);

  fireEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));
  const book = XLSX.read(exports.download.mock.calls[0][0]);
  expect(book.Sheets.KQKD.A1.v).toBe(sheet.title);
  fireEvent.click(screen.getByRole('button', { name: 'Xuất PDF' }));
  expect(exports.print).toHaveBeenCalledWith(expect.stringContaining('Kết quả &lt;kinh doanh&gt;'), 'Ket_qua_kinh_doanh');
  expect(save).not.toHaveBeenCalled();
});

it('chuyển tệp lạ sang phân tích khi người dùng không nhập câu hỏi', async () => {
  const onSend = vi.fn();
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['Trạm', 'Điện phát', 'Tự dùng', 'Điện bán'], ['A', 180, 20, 160], ['B', 220, 30, 190],
  ]), 'Sản lượng');
  const file = new File([], 'z.xlsx');
  Object.defineProperty(file, 'arrayBuffer', { value: async () => XLSX.write(book, { type: 'array', bookType: 'xlsx' }) });
  const { splitChatReportFiles } = await import('../../../lib/reports/splitChatReportFiles');
  render(<AiComposer onSend={onSend} onImportReports={async files => (await splitChatReportFiles(files)).unclassified}
    onStop={vi.fn()} isStreaming={false} attachedDoc={null} onRemoveAttachedDoc={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Tải văn bản, ảnh hoặc biểu mẫu lên'), { target: { files: [file] } });
  fireEvent.click(screen.getByTitle('Gửi tin nhắn'));
  await waitFor(() => expect(onSend).toHaveBeenCalledWith('', [expect.objectContaining({ name: 'z.xlsx',
    textData: expect.stringContaining('A,180,20,160') })]));
});
