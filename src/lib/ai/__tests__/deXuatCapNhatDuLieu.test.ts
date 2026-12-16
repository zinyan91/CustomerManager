import { describe, expect, it, vi } from 'vitest';
import type { AiWriteProposal } from '../../../types/ai';
import {
  executeAiWriteProposal,
  prepareWriteProposal,
  updateProposalFieldValue,
  type WritePermissions,
} from '../actionProposals';
import { TEN_CONG_CU_CAP_NHAT, taoCongCuCapNhatDuLieu } from '../tools/deXuatCapNhatDuLieu';

const fullPerms: WritePermissions = {
  canWriteCustomers: true,
  canWriteCollaterals: true,
  canWriteLoanProgress: true,
  canWritePostLoan: true,
  canWriteBlog: true,
  userId: 'user-1',
  userDisplayName: 'Cán bộ A',
};

describe('deXuatCapNhatDuLieu & actionProposals', () => {
  it('công cụ chỉ đẩy thẻ chờ xác nhận, tuyệt đối không gọi hàm lưu CSDL khi AI gọi tool', async () => {
    const saveCustomer = vi.fn();
    const proposals: AiWriteProposal[] = [];

    const tool = taoCongCuCapNhatDuLieu({
      permissions: fullPerms,
      onProposeAction: (p) => proposals.push(p),
      deps: {
        fetchCustomers: async () => [],
      },
    })[TEN_CONG_CU_CAP_NHAT];

    const res = (await tool({
      loaiDuLieu: 'khach-hang',
      cif: '123456',
      hoTen: 'Trần Thị B',
      thuNhapThang: 0,
    })) as Record<string, unknown>;

    expect(res.trangThai).toBe('cho_xac_nhan');
    expect(saveCustomer).not.toHaveBeenCalled();
    expect(proposals).toHaveLength(1);
    expect(proposals[0].mode).toBe('create');
    expect(proposals[0].payload.MonthlyIncome).toBe(0);
  });

  it('bảo toàn giá trị 0 cho LTV TSĐB và phân biệt cập nhật bản ghi cũ', async () => {
    const res = await prepareWriteProposal(
      {
        loaiDuLieu: 'tai-san-bao-dam',
        cif: '123456',
        maTaiSan: 'TS01',
        loaiTaiSan: 'Hạn chế nhận TS',
        diaChiMoi: 'Địa chỉ mới mẫu',
        ghiChu: 'Không lưu trường ngoài tab',
        giaTriDinhGia: 500000000,
        tyLeLtv: 0,
      },
      fullPerms,
      {
        fetchCustomers: async () => [{ Id: 7, CifKh: '123456', FullName: 'Nguyễn Văn A', MaritalStatus: 'Độc thân' }],
        fetchCollateralsByCustomer: async () => [
          { Id: 99, CustomerId: 7, AssetCode: 'TS01', AssetType: 'Khác', AppraisedValue: 400000000, LtvPercent: 50 },
        ],
      }
    );

    expect('proposal' in res).toBe(true);
    if (!('proposal' in res)) return;
    expect(res.proposal.mode).toBe('update');
    expect(res.proposal.payload.Id).toBe(99);
    expect(res.proposal.payload.LtvPercent).toBe(0);
    expect(res.proposal.payload.AssetType).toBe('Hạn chế nhận TS');
    expect(res.proposal.fields.some((field) => field.key === 'Note')).toBe(false);
    expect(res.proposal.payload).not.toHaveProperty('Note');
    expect(res.proposal.payload.NewAddress).toBe('Địa chỉ mới mẫu');
    const reclassified = updateProposalFieldValue(res.proposal, 'AssetType', 'Loại 3');
    expect(reclassified.payload.LtvPercent).toBe(60);

    const edited = updateProposalFieldValue(res.proposal, 'AppraisedValue', '650.000.000');
    expect(edited.payload.AppraisedValue).toBe(650000000);

    const saveCollateral = vi.fn(async (c) => ({ Id: 99, CustomerId: 7, AssetCode: 'TS01', ...c }));
    const saved = await executeAiWriteProposal(edited, { deps: { saveCollateral } });
    expect(saveCollateral).toHaveBeenCalledWith(expect.objectContaining({ Id: 99, AppraisedValue: 650000000, LtvPercent: 0 }));
    expect(saved.summary).toContain('TS01');
  });

  it('chặn tạo đề xuất khi tài khoản thiếu quyền module tương ứng', async () => {
    const res = await prepareWriteProposal(
      { loaiDuLieu: 'khach-hang', cif: '999', hoTen: 'Test' },
      { ...fullPerms, canWriteCustomers: false }
    );
    expect('error' in res).toBe(true);
  });

  it('kiểm soát sau vay và blog gọi đúng API khi người dùng bấm Xác nhận lưu', async () => {
    const postLoanPrep = await prepareWriteProposal(
      { loaiDuLieu: 'kiem-soat-sau-vay', cif: '100', ketQua: 'watch', ghiNhan: 'Thiếu hóa đơn' },
      fullPerms,
      {
        today: () => '2026-12-06',
        fetchCustomers: async () => [{ Id: 5, CifKh: '100', FullName: 'Lê Văn C', MaritalStatus: 'Độc thân' }],
      }
    );
    expect('proposal' in postLoanPrep).toBe(true);
    if ('proposal' in postLoanPrep) {
      const savePostLoan = vi.fn(async (rec) => ({ Id: 1, ...rec } as never));
      const out = await executeAiWriteProposal(postLoanPrep.proposal, { deps: { savePostLoan } });
      expect(savePostLoan).toHaveBeenCalledWith(expect.objectContaining({ CustomerId: 5, Result: 'watch', PerformedDate: '2026-12-06' }));
      expect(out.summary).toContain('kiểm soát sau vay');
    }

    const blogPrep = await prepareWriteProposal(
      { loaiDuLieu: 'blog-nghiep-vu', tieuDe: 'Bài mới', noiDung: 'Nội dung mẫu' },
      fullPerms
    );
    expect('proposal' in blogPrep).toBe(true);
    if ('proposal' in blogPrep) {
      const createBlogPost = vi.fn(async (draft) => ({ id: 'b1', ...draft } as never));
      const out = await executeAiWriteProposal(blogPrep.proposal, { userDisplayName: 'Admin', deps: { createBlogPost } });
      expect(createBlogPost).toHaveBeenCalledWith(expect.objectContaining({ title: 'Bài mới' }), 'Admin');
      expect(out.summary).toContain('Bài mới');
    }
  });
});

describe('Nhập pháp lý khách hàng qua trợ lý', () => {
  const row = { Id: 8, FullName: 'Nguyễn An', CifKh: '', MaritalStatus: '', Phone: '0900000000' };
  const input = { loaiDuLieu: 'khach-hang', hoTen: 'NGUYỄN  AN', cccd: '001234567890', dienThoai: '0911111111', diaChi: 'Huế' };
  const prepare = (rows: typeof row[]) => prepareWriteProposal(input, fullPerms, { fetchCustomers: async () => rows });

  it('tạo mới không cần CIF và giữ số 0 đầu', async () => {
    const result = await prepare([]);
    if ('error' in result) throw new Error(result.error);
    const saveCustomer = vi.fn().mockResolvedValue(row);
    await executeAiWriteProposal(result.proposal, { deps: { fetchCustomers: async () => [], saveCustomer } });
    expect(saveCustomer).toHaveBeenCalledWith(expect.objectContaining({
      CifKh: '', NationalId: input.cccd, Phone: input.dienThoai, Address: 'Huế',
    }), undefined);
  });

  it('chỉ ghi ô trống, kể cả khi địa chỉ vừa được nhập lúc chờ lưu', async () => {
    const result = await prepare([row]);
    if ('error' in result) throw new Error(result.error);
    expect(result.proposal.payload).toEqual({ Id: 8, FullName: row.FullName, NationalId: input.cccd, Address: 'Huế' });
    const updated = { ...row, Address: 'Hà Nội' };
    const saveCustomer = vi.fn().mockResolvedValue(updated);
    await executeAiWriteProposal(result.proposal, { deps: { fetchCustomers: async () => [updated], saveCustomer } });
    expect(saveCustomer).toHaveBeenCalledWith({ NationalId: input.cccd }, updated);
  });

  it('chặn CIF cả khi lập thẻ lẫn khi xác nhận', async () => {
    const protectedRow = { ...row, CifKh: '012' };
    expect(await prepare([protectedRow])).toHaveProperty('error');
    const result = await prepare([row]);
    if ('error' in result) throw new Error(result.error);
    const saveCustomer = vi.fn();
    await expect(executeAiWriteProposal(result.proposal, { deps: {
      fetchCustomers: async () => [protectedRow], saveCustomer,
    } })).rejects.toThrow('CIF');
    expect(saveCustomer).not.toHaveBeenCalled();
  });

  it('không tự chọn người trùng tên, sai căn cước hoặc tạo trùng khi đủ dữ liệu', async () => {
    const conflict = { ...row, NationalId: '123' };
    const complete = { ...row, NationalId: input.cccd, Address: 'Huế' };
    expect(await prepare([row, { ...row, Id: 9 }])).toHaveProperty('error');
    expect(await prepare([conflict])).toHaveProperty('error');
    expect(await prepare([complete])).toHaveProperty('error');
  });
});
