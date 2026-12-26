import { describe, expect, it } from 'vitest';
import { TEN_CONG_CU_LAI_SUAT, taoCongCuLaiSuatVaCof } from '../tools/traCuuLaiSuatVaCof';
import { TEN_CONG_CU_QUY_DINH, taoCongCuQuyDinh } from '../tools/traCuuQuyDinhNghiepVu';
import {
  TEN_CONG_CU_SAU_VAY,
  TEN_CONG_CU_VAN_THU,
  taoCongCuSauVay,
  taoCongCuVanThu,
} from '../tools/traCuuVanThuVaSauVay';

describe('traCuuLaiSuatVaCof', () => {
  it('đọc đúng chương trình lãi suất đang hiệu lực và bảng COF theo từ khóa', async () => {
    const tool = taoCongCuLaiSuatVaCof({
      canReadRates: true,
      canReadCof: true,
      today: () => '2026-12-06',
      fetchRatePrograms: async () => [
        {
          Id: 1,
          Kind: 'cho_vay_ngan_han',
          Name: 'Gói SXKD Q4/2026',
          DocumentNumber: '3177/2026/TB-TGĐ',
          EffectiveFrom: '2026-10-01',
          EffectiveTo: null,
          AllowRateReduction: true,
          AllowPrepayFeeWaive: false,
          SourceVerified: true,
        },
      ],
      fetchTiers: async () => [
        { Id: 10, ProgramId: 1, Label: 'Gói 6 tháng ưu đãi', FixedMonths: 6, MinTenorMonths: 6, RateAnnual: 0.068, SortOrder: 1 },
        { Id: 11, ProgramId: 1, Label: 'Gói 12 tháng', FixedMonths: 12, MinTenorMonths: 12, RateAnnual: 0.075, SortOrder: 2 },
      ],
      fetchPrepayFees: async () => [],
      fetchFeeOptions: async () => [],
      fetchConditions: async () => [],
      fetchAuthorities: async () => [],
      fetchCofPrograms: async () => [
        { Id: 5, Name: 'COF VND 2026', DocumentNumber: '2523/2026/TB-BĐH', EffectiveFrom: '2026-08-01', SourceVerified: true },
      ],
      fetchCofStandardRates: async () => [
        { Id: 1, ProgramId: 5, Section: 'vnd_thong_thuong', TenorLabel: '6 tháng', FixedRate: 0.051, Reset3M: 0.049, SortOrder: 1 },
      ],
      fetchCofRateItems: async () => [],
    })[TEN_CONG_CU_LAI_SUAT];

    const res = (await tool({ phanMuc: 'tat-ca', tuKhoa: '6 tháng' })) as { noiDung: string };
    expect(res.noiDung).toContain('3177/2026/TB-TGĐ');
    expect(res.noiDung).toContain('6,8%');
    expect(res.noiDung).not.toContain('7,5%');
    expect(res.noiDung).toContain('2523/2026/TB-BĐH');
    expect(res.noiDung).toContain('5,1%');
  });
});

describe('traCuuQuyDinhNghiepVu', () => {
  it('tra được biểu phí 2932, tính phí SMS, charge code, chính sách thẻ, MĐSDV và blog', async () => {
    const tool = taoCongCuQuyDinh({
      canReadServiceFees: true,
      canReadCardPolicies: true,
      canReadMdsdv: true,
      canReadBlog: true,
      fetchBlogPosts: async () => [
        {
          id: 'b1',
          slug: 'doi-soat-192',
          title: 'Hướng dẫn đối soát bảng 192',
          category: 'Nghiệp vụ',
          summary: 'Cách đối chiếu dư nợ với báo cáo',
          content: 'Kiểm tra theo mã CIF và kỳ hạn.',
          tags: ['192'],
          isPinned: true,
          authorId: null,
          authorName: 'Admin',
          createdAt: '',
          updatedAt: '',
        },
      ],
    })[TEN_CONG_CU_QUY_DINH];

    const feeRes = (await tool({ danhMuc: 'bieu-phi', tuKhoa: 'SMS', soTinNhanSms: 30 })) as { noiDung: string };
    expect(feeRes.noiDung).toContain('2932/2026/QĐ-BĐH');
    expect(feeRes.noiDung).toContain('23.000');

    const ccRes = (await tool({ danhMuc: 'charge-code', tuKhoa: 'CN-STD.44' })) as { noiDung: string };
    expect(ccRes.noiDung).toContain('Phí mở tài khoản');

    const cardRes = (await tool({ danhMuc: 'chinh-sach-the', tuKhoa: 'A1_KHCN' })) as { noiDung: string };
    expect(cardRes.noiDung).toContain('90% × giá trị tiền gửi');

    const mdsdvRes = (await tool({ danhMuc: 'muc-dich-sdv', tuKhoa: 'gạo' })) as { noiDung: string };
    expect(mdsdvRes.noiDung).toContain('Mã mục đích sử dụng vốn');

    const blogRes = (await tool({ danhMuc: 'blog', tuKhoa: '192' })) as { noiDung: string };
    expect(blogRes.noiDung).toContain('Hướng dẫn đối soát bảng 192');
  });
});

describe('traCuuVanThu và docKiemSoatSauVay phân quyền module', () => {
  it('từ chối khi thiếu quyền module và trả dữ liệu thật khi đủ quyền', async () => {
    const deniedDispatch = taoCongCuVanThu({ canReadDispatches: false })[TEN_CONG_CU_VAN_THU];
    expect(await deniedDispatch({})).toHaveProperty('khongCoQuyen');

    const allowedDispatch = taoCongCuVanThu({
      canReadDispatches: true,
      today: () => '2026-12-06',
      listDocs: async () => [
        {
          id: '1',
          category: 'cong-van',
          docNumber: '3541/TB',
          title: 'Tuần lễ vàng tiết kiệm',
          issuedDate: '2026-11-20',
          effectiveFrom: '2026-11-20',
          effectiveTo: null,
          files: [],
          createdAt: '',
          updatedAt: '',
        },
      ],
    })[TEN_CONG_CU_VAN_THU];
    const docRes = (await allowedDispatch({ tuKhoa: '3541' })) as { soLuongKhop: number; noiDung: string };
    expect(docRes.soLuongKhop).toBe(1);
    expect(docRes.noiDung).toContain('Tuần lễ vàng tiết kiệm');

    const deniedPostLoan = taoCongCuSauVay({ canReadPostLoan: false })[TEN_CONG_CU_SAU_VAY];
    expect(await deniedPostLoan({})).toHaveProperty('khongCoQuyen');

    const allowedPostLoan = taoCongCuSauVay({
      canReadPostLoan: true,
      fetchCustomers: async () => [{ Id: 1, CifKh: '1001', FullName: 'Nguyễn Văn A', MaritalStatus: 'Kết hôn' }],
      fetchRecords: async () => [
        {
          Id: 9,
          ControlType: 'periodic',
          ControlKey: 'k1',
          CustomerId: 1,
          MasterHdtd: 'HD01',
          PeriodIndex: 1,
          DueDate: '2026-12-01',
          PerformedDate: '2026-12-02',
          Result: 'watch',
          Findings: 'Chậm bổ sung hóa đơn đầu vào',
        },
      ],
    })[TEN_CONG_CU_SAU_VAY];
    const plRes = (await allowedPostLoan({ ketQua: 'watch' })) as { soLuongKhop: number; noiDung: string };
    expect(plRes.soLuongKhop).toBe(1);
    expect(plRes.noiDung).toContain('Nguyễn Văn A');
    expect(plRes.noiDung).toContain('Chậm bổ sung hóa đơn đầu vào');
  });
});
