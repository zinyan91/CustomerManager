// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { AiComposer } from '../AiComposer';
import { AiInventoryImportCard } from '../AiInventoryImportCard';
import { useAiInventoryImport } from '../../../hooks/useAiInventoryImport';

const calls = vi.hoisted(() => ({
  insert: vi.fn().mockResolvedValue({ error: null }),
  update: vi.fn().mockResolvedValue(undefined),
  read: vi.fn(),
}));
vi.mock('../../../lib/supabase', () => ({ supabase: { from: () => ({ insert: calls.insert }) } }));
vi.mock('../../../lib/api/aiInventoryWriteApi', () => ({ saveAiInventory: calls.update }));
vi.mock('../../../lib/api/aiInventoryReadApi', () => ({ fetchAiInventoryCatalog: calls.read }));
const old = { Id: 'a', CategoryName: 'Spa', Code: 'SP1', Name: 'Kem', Unit: 'Hộp',
  UnitPrice: 50, BeginningQty: 3, ImportQty: 1, ExportQty: 0, UpdatedAt: 'v1' };

function Chat() {
  const state = useAiInventoryImport('user', true);
  return <>
    <AiComposer onSend={vi.fn()} onImportInventory={state.prepare} onStop={vi.fn()} isStreaming={false}
      attachedDoc={null} onRemoveAttachedDoc={vi.fn()} />
    <AiInventoryImportCard state={state} />
  </>;
}

async function preview(button = 'Cập nhật hàng tồn kho') {
  calls.read.mockResolvedValue([old]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['Nhóm hàng','Mã hàng','Tên hàng','ĐVT','Đơn giá'],
    ['Spa','SP1','Kem','Hộp',0], ['Spa','SP2','Sữa','Hộp',15000], ['Spa','SP3','Mật','Chai',20],
  ]), 'Kho');
  const file = new File([], 'kho.xlsx');
  Object.defineProperty(file, 'arrayBuffer', { value: async () => XLSX.write(book, { type: 'array', bookType: 'xlsx' }) });
  render(<Chat />);
  fireEvent.change(screen.getByLabelText('Tải văn bản, ảnh hoặc biểu mẫu lên'), { target: { files: [file] } });
  fireEvent.click(await screen.findByRole('button', { name: button }));
  return screen.findByRole('button', { name: 'Xác nhận lưu 3 mặt hàng' });
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('xem trước rồi xác nhận một lần để thêm hai và sửa một mặt hàng', async () => {
  const save = await preview('Gửi tin nhắn');
  expect(calls.insert).not.toHaveBeenCalled();
  expect(calls.update).not.toHaveBeenCalled();
  fireEvent.click(save);
  expect(await screen.findByText('Đã lưu 3/3 mặt hàng')).toBeTruthy();
  expect(calls.insert.mock.calls[0][0]).toHaveLength(2);
  expect(calls.update).toHaveBeenCalledOnce();
  expect(calls.update.mock.calls[0][0].payload.UnitPrice).toBe(0);
});

it('chặn toàn lô khi phiên bản thay đổi trước lúc xác nhận', async () => {
  const save = await preview();
  calls.read.mockResolvedValueOnce([{ ...old, UpdatedAt: 'v2' }]);
  fireEvent.click(save);
  expect(await screen.findByText(/Kho đã thay đổi/)).toBeTruthy();
  expect(calls.insert).not.toHaveBeenCalled();
  expect(calls.update).not.toHaveBeenCalled();
});

it('báo chính xác số dòng đã lưu nếu một dòng lỗi sau khi bắt đầu ghi', async () => {
  const save = await preview();
  calls.update.mockRejectedValueOnce(new Error('Không có quyền ghi'));
  fireEvent.click(save);
  expect(await screen.findByText('Đã lưu 2/3 mặt hàng')).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('Không có quyền ghi');
});
