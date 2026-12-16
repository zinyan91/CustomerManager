import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAllCreditContractsAPI } from '../../api/creditContractApi';
import { taoCongCuDanhMucCrm } from '../tools/docDanhMucCrm';

vi.mock('../../api/creditContractApi', () => ({ fetchAllCreditContractsAPI: vi.fn() }));

describe('công cụ đọc danh mục CRM', () => {
  beforeEach(() => vi.clearAllMocks());

  it('chỉ khai báo những phân hệ mà phiên hiện tại được mở', async () => {
    expect(taoCongCuDanhMucCrm(['dispatch'])).toBeUndefined();
    const tool = taoCongCuDanhMucCrm(['tools'])!;
    expect(tool.declaration.parameters.properties.phanHe.enum).toEqual(['blog']);
    await expect(tool.handlers.docDanhMucCrm({ phanHe: 'credit-contracts' })).rejects.toThrow('ngoài phạm vi');
    expect(fetchAllCreditContractsAPI).not.toHaveBeenCalled();
  });

  it('tôn trọng màn hóa đơn đã bị tắt và giới hạn nhật ký cho quản trị', async () => {
    const employee = taoCongCuDanhMucCrm(['inventory'], ['retail-invoice'], 'user')!;
    expect(employee.declaration.parameters.properties.phanHe.enum).toEqual(['inventory', 'purchase-statement']);
    await expect(employee.handlers.docDanhMucCrm({ phanHe: 'customer-transfer' })).rejects.toThrow('ngoài phạm vi');
    const admin = taoCongCuDanhMucCrm([], [], 'master_admin')!;
    expect(admin.declaration.parameters.properties.phanHe.enum).toEqual(['customer-transfer']);
  });

  it('đọc lại dữ liệu theo mỗi lượt và chỉ trả các trường phục vụ tra cứu', async () => {
    vi.mocked(fetchAllCreditContractsAPI)
      .mockResolvedValueOnce([{ Id: 1, CustomerId: 9, HdtdNumber: 'HD-A', ContractAmount: 100, Note: 'Ghi chú nội bộ' }])
      .mockResolvedValueOnce([{ Id: 1, CustomerId: 9, HdtdNumber: 'HD-A', ContractAmount: 125 }]);
    const tool = taoCongCuDanhMucCrm(['credit'])!;
    const args = { phanHe: 'credit-contracts', tuKhoa: 'hd-a' };
    const first = await tool.handlers.docDanhMucCrm(args);
    const second = await tool.handlers.docDanhMucCrm(args);
    expect(first).toMatchObject({ nguon: '/credit-contracts', soKetQua: 1, duLieu: [{ soTienHopDong: 100 }] });
    expect(second).toMatchObject({ duLieu: [{ soTienHopDong: 125 }] });
    expect(JSON.stringify(first)).not.toContain('Ghi chú nội bộ');
  });
});

vi.mock('../../api/aiInventoryReadApi', () => ({
  fetchAiInvoiceCatalog: vi.fn(), fetchAiPurchaseCatalog: vi.fn(),
  fetchAiInventoryCatalog: async () => Array.from({ length: 13 }, (_, Id) => ({
    Id, CategoryName: 'HTK Spa', Name: 'Tinh dầu', Code: 'TD', Unit: 'Lọ',
    BeginningQty: 4, ImportQty: 2, ExportQty: 1, UnitPrice: 100,
  })),
}));

it('Felix tính tồn trên toàn bộ kết quả, kể cả ngoài trang đầu', async () => {
  const tool = taoCongCuDanhMucCrm(['inventory'])!;
  const result = await tool.handlers.docDanhMucCrm({ phanHe: 'inventory', tuKhoa: 'spa', trang: 2 });
  expect(result).toMatchObject({ soKetQua: 13, tongGiaTriTon: 6500,
    duLieu: [{ endingQty: 5, endingValue: 500 }] });
});
