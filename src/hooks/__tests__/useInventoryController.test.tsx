// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { INVENTORY_TEMPLATES } from '../../data/inventoryTemplates';
import { useInventoryController } from '../useInventoryController';

const h = vi.hoisted(() => ({
  fetch: vi.fn(),
  save: vi.fn(),
  saveOne: vi.fn(),
  deleteOne: vi.fn(),
  deleteMany: vi.fn(),
  confirm: vi.fn(),
  download: vi.fn(),
}));
vi.mock('../../context/ConfirmContext', () => ({ useConfirm: () => h.confirm }));
vi.mock('../useInventoryDebts', () => ({ useInventoryDebts: () => ({ receivables: [], payables: [] }) }));
vi.mock('../../lib/xlsExport', () => ({ downloadBytes: h.download }));
vi.mock('../../lib/inventoryDb', () => ({
  fetchInventoryCategoryCounts: async () => new Map([['Kho phụ', 2]]),
  fetchInventoryItemsDb: h.fetch,
  saveInventoryItemDb: h.saveOne,
  saveAllInventoryItemsDb: h.save,
  deleteInventoryItemDb: h.deleteOne,
  deleteInventoryItemsDb: h.deleteMany,
}));
vi.mock('../../lib/templateStore', () => ({
  loadInventoryTemplates: () => INVENTORY_TEMPLATES,
  fetchInventoryTemplatesFromCloud: async () => INVENTORY_TEMPLATES,
}));

afterEach(cleanup);

beforeEach(() => {
  h.fetch.mockReset();
  h.save.mockReset().mockResolvedValue(undefined);
  h.saveOne.mockReset().mockResolvedValue({ syncedToServer: true });
  h.deleteOne.mockReset().mockResolvedValue({ syncedToServer: true });
  h.deleteMany.mockReset().mockResolvedValue({ syncedToServer: true, deletedCount: 0 });
  h.confirm.mockReset().mockResolvedValue(true);
  h.download.mockReset();
});

it('bỏ phản hồi cũ và xuất đúng hàng đã lưu sau khi đổi nhóm nhanh', async () => {
  const [, spa, , , , , , laptop] = INVENTORY_TEMPLATES;
  let finish!: (rows: unknown[]) => void;
  const saved = { ...laptop.items[0], id: '1', name: 'Laptop đã lưu' };
  h.fetch.mockResolvedValueOnce([]).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce([saved]).mockRejectedValueOnce(new Error('Lỗi đọc kho'));
  const { result } = renderHook(useInventoryController);
  await waitFor(() => expect(result.current.inventoryReady).toBe(true));
  act(() => result.current.handleSelectTemplate(spa.id));
  expect(result.current.inventoryReady).toBe(false);
  act(() => result.current.handleSelectTemplate(laptop.id));
  await waitFor(() => expect(result.current.items).toEqual([saved]));
  await act(async () => finish(spa.items));
  expect(result.current.options).toContainEqual({ id: laptop.id, name: laptop.name, count: 1 });
  expect(result.current.options).toContainEqual({ id: 'saved:Kho phụ', name: 'Kho phụ', count: 2 });
  expect(h.save).not.toHaveBeenCalled();
  result.current.handleExportExcel('tab');
  const book = XLSX.read(h.download.mock.calls[0][0], { type: 'array' });
  expect(XLSX.utils.sheet_to_csv(book.Sheets[book.SheetNames[0]])).toContain(saved.name);
  act(() => result.current.handleSelectTemplate(spa.id));
  await waitFor(() => expect(result.current.inventoryError).toBe('Lỗi đọc kho'));
  expect(result.current.inventoryReady).toBe(false);
  expect(result.current.items).toEqual([]);
});

it('dùng mẫu Spa khi truy vấn thành công và nhóm chưa có hàng', async () => {
  h.fetch.mockResolvedValue([]);
  const spa = INVENTORY_TEMPLATES[1];
  const { result } = renderHook(useInventoryController);
  await waitFor(() => expect(result.current.inventoryReady).toBe(true));
  act(() => result.current.handleSelectTemplate(spa.id));
  await waitFor(() => expect(result.current.inventoryReady).toBe(true));
  expect(result.current.items.map(item => item.name)).toEqual(spa.items.map(item => item.name));
  expect(h.save).toHaveBeenCalledWith(result.current.items, spa.name);
});

it('nạp lại số liệu khi Felix lưu vào nhóm đang mở', async () => {
  const group = INVENTORY_TEMPLATES[0];
  const item = { ...group.items[0], id: '1' };
  h.fetch.mockResolvedValueOnce([item]).mockResolvedValue([{ ...item, importQty: 321 }]);
  const { result } = renderHook(useInventoryController);
  await waitFor(() => expect(result.current.inventoryReady).toBe(true));
  act(() => { window.dispatchEvent(new CustomEvent('inventory-saved', { detail: group.name })); });
  await waitFor(() => expect(result.current.items[0]?.importQty).toBe(321));
});

it('xóa hết mặt hàng bằng deleteInventoryItemsDb và không tự bơm lại dữ liệu mẫu khi DB trả []', async () => {
  const group = INVENTORY_TEMPLATES[0];
  const row1 = { ...group.items[0], id: 'id-1' };
  const row2 = { ...group.items[1], id: 'id-2' };
  h.fetch.mockResolvedValueOnce([row1, row2]).mockResolvedValue([]);
  h.deleteMany.mockResolvedValue({ syncedToServer: true, deletedCount: 2 });

  const { result } = renderHook(useInventoryController);
  await waitFor(() => expect(result.current.inventoryReady).toBe(true));
  expect(result.current.items).toHaveLength(2);

  await act(async () => {
    await result.current.clearAllItems();
  });

  expect(h.deleteMany).toHaveBeenCalledWith(['id-1', 'id-2']);
  expect(result.current.items).toEqual([]);

  act(() => { window.dispatchEvent(new CustomEvent('inventory-saved', { detail: group.name })); });
  await waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(result.current.inventoryReady).toBe(true));
  expect(result.current.items).toEqual([]);
  expect(h.save).not.toHaveBeenCalled();
});

it('khi xóa hết trên DB thất bại thì báo lỗi và không giả báo thành công', async () => {
  const group = INVENTORY_TEMPLATES[0];
  const row1 = { ...group.items[0], id: 'id-1' };
  h.fetch.mockResolvedValue([row1]);
  h.deleteMany.mockResolvedValue({ syncedToServer: false, deletedCount: 0, error: 'RLS chặn xóa' });

  const { result } = renderHook(useInventoryController);
  await waitFor(() => expect(result.current.inventoryReady).toBe(true));

  await act(async () => {
    await result.current.clearAllItems();
  });

  expect(result.current.notification?.type).toBe('error');
  expect(result.current.notification?.message).toContain('RLS chặn xóa');
});
