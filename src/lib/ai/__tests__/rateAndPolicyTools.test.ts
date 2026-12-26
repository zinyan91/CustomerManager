import { describe, expect, it, vi } from 'vitest';
import type { CofProgram } from '../../cof';
import type { RateProgram } from '../../rateQuote';
import { TEN_CONG_CU_LAI_SUAT, taoCongCuLaiSuatVaCof } from '../tools/traCuuLaiSuatVaCof';
import { TEN_CONG_CU_QUY_DINH, taoCongCuQuyDinh } from '../tools/traCuuQuyDinhNghiepVu';

const rateProgram: RateProgram = {
  Id: 1,
  Kind: 'huy_dong',
  Name: 'Biểu huy động T12',
  DocumentNumber: 'VB-01',
  EffectiveFrom: '2026-01-01',
  AllowRateReduction: false,
  AllowPrepayFeeWaive: false,
  SourceVerified: true,
};

const cofProgram: CofProgram = {
  Id: 10,
  Name: 'COF T12',
  DocumentNumber: 'COF-01',
  EffectiveFrom: '2026-01-01',
  SourceVerified: true,
};

describe('traCuuLaiSuatVaCof — kiểm quyền rate-quote và cof', () => {
  it('từ chối và không gọi API khi thiếu cả quyền lãi suất lẫn COF', async () => {
    const fetchRatePrograms = vi.fn();
    const fetchCofPrograms = vi.fn();
    const tool = taoCongCuLaiSuatVaCof({
      canReadRates: false,
      canReadCof: false,
      fetchRatePrograms,
      fetchCofPrograms,
    })[TEN_CONG_CU_LAI_SUAT];

    const res = (await tool({ phanMuc: 'tat-ca' })) as Record<string, unknown>;
    expect(String(res.khongCoQuyen)).toContain('chưa được cấp quyền');
    expect(fetchRatePrograms).not.toHaveBeenCalled();
    expect(fetchCofPrograms).not.toHaveBeenCalled();
  });

  it('chỉ có quyền rate-quote: từ chối phanMuc=cof và lọc bỏ COF khi hỏi tat-ca', async () => {
    const fetchRatePrograms = vi.fn().mockResolvedValue([rateProgram]);
    const fetchCofPrograms = vi.fn().mockResolvedValue([cofProgram]);
    const tool = taoCongCuLaiSuatVaCof({
      canReadRates: true,
      canReadCof: false,
      today: () => '2026-12-01',
      fetchRatePrograms,
      fetchTiers: vi.fn().mockResolvedValue([]),
      fetchPrepayFees: vi.fn().mockResolvedValue([]),
      fetchFeeOptions: vi.fn().mockResolvedValue([]),
      fetchConditions: vi.fn().mockResolvedValue([]),
      fetchAuthorities: vi.fn().mockResolvedValue([]),
      fetchCofPrograms,
    })[TEN_CONG_CU_LAI_SUAT];

    const denied = (await tool({ phanMuc: 'cof' })) as Record<string, unknown>;
    expect(String(denied.khongCoQuyen)).toContain('COF');
    expect(fetchCofPrograms).not.toHaveBeenCalled();

    const all = (await tool({ phanMuc: 'tat-ca' })) as { noiDung: string };
    expect(all.noiDung).toContain('Biểu huy động T12');
    expect(all.noiDung).not.toContain('COF T12');
    expect(fetchCofPrograms).not.toHaveBeenCalled();
  });

  it('chỉ có quyền cof: từ chối phanMuc=huy-dong và chỉ trả COF khi hỏi tat-ca', async () => {
    const fetchRatePrograms = vi.fn().mockResolvedValue([rateProgram]);
    const fetchCofPrograms = vi.fn().mockResolvedValue([cofProgram]);
    const tool = taoCongCuLaiSuatVaCof({
      canReadRates: false,
      canReadCof: true,
      today: () => '2026-12-01',
      fetchRatePrograms,
      fetchCofPrograms,
      fetchCofStandardRates: vi.fn().mockResolvedValue([]),
      fetchCofRateItems: vi.fn().mockResolvedValue([]),
    })[TEN_CONG_CU_LAI_SUAT];

    const denied = (await tool({ phanMuc: 'huy-dong' })) as Record<string, unknown>;
    expect(String(denied.khongCoQuyen)).toContain('biểu lãi suất');
    expect(fetchRatePrograms).not.toHaveBeenCalled();

    const all = (await tool({ phanMuc: 'tat-ca' })) as { noiDung: string };
    expect(all.noiDung).toContain('COF T12');
    expect(all.noiDung).not.toContain('Biểu huy động');
    expect(fetchRatePrograms).not.toHaveBeenCalled();
  });
});

describe('traCuuQuyDinhNghiepVu — lọc từng nguồn theo quyền màn hình', () => {
  it('từ chối và không gọi blog API khi không có quyền nguồn nào', async () => {
    const fetchBlogPosts = vi.fn();
    const tool = taoCongCuQuyDinh({ fetchBlogPosts })[TEN_CONG_CU_QUY_DINH];

    const res = (await tool({ danhMuc: 'tat-ca' })) as Record<string, unknown>;
    expect(String(res.khongCoQuyen)).toContain('chưa được cấp quyền');
    expect(fetchBlogPosts).not.toHaveBeenCalled();
  });

  it('chỉ có quyền card-policies: chặn nguồn khác và không gọi blog khi hỏi tat-ca', async () => {
    const fetchBlogPosts = vi.fn();
    const tool = taoCongCuQuyDinh({
      canReadCardPolicies: true,
      fetchBlogPosts,
    })[TEN_CONG_CU_QUY_DINH];

    for (const danhMuc of ['bieu-phi', 'charge-code', 'muc-dich-sdv', 'blog']) {
      const denied = (await tool({ danhMuc })) as Record<string, unknown>;
      expect(String(denied.khongCoQuyen), danhMuc).toContain('chưa được cấp quyền');
    }
    expect(fetchBlogPosts).not.toHaveBeenCalled();

    const all = (await tool({ danhMuc: 'tat-ca' })) as { noiDung: string };
    expect(all.noiDung).toContain('Chính sách cấp hạn mức thẻ tín dụng');
    expect(all.noiDung).not.toContain('Biểu phí dịch vụ');
    expect(all.noiDung).not.toContain('Charge Code');
    expect(all.noiDung).not.toContain('Blog nghiệp vụ');
    expect(fetchBlogPosts).not.toHaveBeenCalled();
  });

  it('chỉ có quyền mdsdv: vẫn trả danh mục MĐSDV khi hỏi tat-ca không kèm từ khóa', async () => {
    const tool = taoCongCuQuyDinh({ canReadMdsdv: true })[TEN_CONG_CU_QUY_DINH];
    const all = (await tool({ danhMuc: 'tat-ca' })) as { noiDung: string };
    expect(all.noiDung).toContain('Mã mục đích sử dụng vốn');
  });
});
