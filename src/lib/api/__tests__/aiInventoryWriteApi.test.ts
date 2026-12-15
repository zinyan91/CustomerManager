import { expect, it, vi } from 'vitest';
import { inventoryProposal } from '../../ai/inventoryProposal';
import { saveAiInventory } from '../aiInventoryWriteApi';

const query = vi.hoisted(() => ({
  select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(), insert: vi.fn().mockReturnThis(), range: vi.fn(),
  maybeSingle: vi.fn(), single: vi.fn(),
}));
vi.mock('../../supabase', () => ({ supabase: { from: () => query } }));
const row = { Id: 'id', CategoryName: 'Spa', Code: 'SP1', Name: 'Kem', Unit: 'Hộp',
  UnitPrice: 7, BeginningQty: 2, ImportQty: 0, ExportQty: 0, UpdatedAt: 'v1' };
const input = { nhomHang: 'Spa', maHang: 'SP1', tenHang: 'Kem', donGia: 10, donViTinh: 'Hộp' };

it('chặn ghi đè khi phiên bản đã thay đổi', async () => {
  const result = inventoryProposal(input, [row], 'card');
  if ('error' in result) throw Error(result.error);
  query.maybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(saveAiInventory(result.proposal)).rejects.toThrow('đã thay đổi');
  expect(query.eq).toHaveBeenCalledWith('UpdatedAt', 'v1');
  expect(query.eq).toHaveBeenCalledWith('Id', 'id');
  expect(query.eq).toHaveBeenCalledWith('CategoryName', 'Spa');
});

it('kiểm tra lại mã khi thêm và báo nguyên lỗi ghi của máy chủ', async () => {
  const result = inventoryProposal({ ...input, thaoTacKho: 'them' }, [], 'card');
  if ('error' in result) throw Error(result.error);
  query.range.mockResolvedValueOnce({ data: [row] }).mockResolvedValueOnce({ data: [] });
  await expect(saveAiInventory(result.proposal)).rejects.toThrow('đã có');
  expect(query.insert).not.toHaveBeenCalled();
  query.single.mockResolvedValue({ error: { message: 'Không được phép ghi' } });
  await expect(saveAiInventory(result.proposal)).rejects.toThrow('Không được phép ghi');
  expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ Id: 'card', Code: 'SP1', UnitPrice: 10 }));
});
