import { expect, it, vi } from 'vitest';
import { prepareWriteProposal, executeAiWriteProposal, updateProposalFieldValue } from '../actionProposals';

const row = { Id: 'a', CategoryName: 'HTK Spa', Code: 'SP1', Name: 'Tinh dầu', Unit: 'Chai',
  UnitPrice: 150000, BeginningQty: 8, ImportQty: 3, ExportQty: 1, UpdatedAt: 'v1' };
const perms = { canWriteInventory: true, canWriteBlog: false, canWritePostLoan: false,
  canWriteCustomers: false, canWriteCollaterals: false, canWriteLoanProgress: false };
const args = { loaiDuLieu: 'hang-ton-kho', nhomHang: 'Spa', maHang: 'sp1', donGia: 0 };

it('nhận diện nhóm, giữ số lượng, ghi đè giá bằng 0 sau xác nhận', async () => {
  const saveInventory = vi.fn();
  const result = await prepareWriteProposal(args, perms, { fetchInventory: async () => [row] });
  if ('error' in result) throw Error(result.error);
  expect(result.proposal.mode).toBe('update');
  expect(result.proposal.payload).toMatchObject({ UnitPrice: 0, ImportQty: 3 });
  expect(result.proposal.fields.find(f => f.key === 'UnitPrice')?.previousValue).toBe('150000');
  await expect(executeAiWriteProposal(result.proposal, { deps: { saveInventory } })).rejects.toThrow('quyền');
  expect(saveInventory).not.toHaveBeenCalled();
  await executeAiWriteProposal(result.proposal, { canWriteInventory: true, deps: { saveInventory } });
  expect(saveInventory).toHaveBeenCalledOnce();
});

it('không đọc khi thiếu quyền, không đoán khi trùng tên, không nhận số âm', async () => {
  const fetchInventory = vi.fn(async () => [row, { ...row, Id: 'b', Code: 'B' }]);
  expect(await prepareWriteProposal(args, { ...perms, canWriteInventory: false }, { fetchInventory })).toHaveProperty('error');
  expect(fetchInventory).not.toHaveBeenCalled();
  expect(await prepareWriteProposal({ ...args, maHang: '', tenHang: 'Tinh dau' }, perms, { fetchInventory })).toHaveProperty('error');
  expect(await prepareWriteProposal({ ...args, donGia: -1 }, perms, { fetchInventory })).toHaveProperty('error');
});

it('tạo mặt hàng mới, không biến yêu cầu ghi đè sai mã thành thêm mới', async () => {
  const input = { ...args, tenHang: 'Kem', donViTinh: 'Hộp', nhapTrongKy: 2 };
  const deps = { fetchInventory: async () => [] };
  expect(await prepareWriteProposal({ ...input, thaoTacKho: 'them' }, perms, deps))
    .toMatchObject({ proposal: { mode: 'create', payload: { ImportQty: 2, BeginningQty: 0 } } });
  expect(await prepareWriteProposal({ ...input, thaoTacKho: 'cap-nhat' }, perms, deps)).toHaveProperty('error');
});

it('đối chiếu theo tên không dấu mà không sửa tên gốc, chặn giá trị chỉnh sai', async () => {
  const result = await prepareWriteProposal({ ...args, maHang: '', tenHang: 'Tinh dau' }, perms, { fetchInventory: async () => [row] });
  if ('error' in result) throw Error(result.error);
  expect(result.proposal.payload.Name).toBe(row.Name);
  const invalid = updateProposalFieldValue(result.proposal, 'UnitPrice', 'abc');
  await expect(executeAiWriteProposal(invalid, { canWriteInventory: true })).rejects.toThrow('Đơn giá');
});
