import { describe, expect, it } from 'vitest';
import {
  DRAFT_SECTIONS, PROGRAM_FIELDS, diffRateProgram, draftErrors, draftInputText, draftSection,
  parseDraftInput, previousVerifiedProgram, type RateProgramData,
} from '../rateProgramDraft';
import type { RateProgram } from '../rateQuote';

const prev: RateProgramData = {
  program: { DocumentNumber: '2400/2026', Name: 'Ưu đãi ngắn hạn', EffectiveFrom: '2026-10-01', FloatingSpreadAnnual: 0.035 },
  sections: {
    loanTiers: [
      { PackageCode: 'G1', Label: 'Cố định 3 tháng', RateAnnual: 0.065, MinFeeRatio: 0.002 },
      { PackageCode: 'G2', Label: 'Cố định 6 tháng', RateAnnual: 0.07 },
    ],
    prepaymentFees: [{ YearFrom: 1, FeeRatio: 0.03 }],
  },
};

describe('diffRateProgram', () => {
  it('liệt kê ô đổi số, dòng mới, dòng bị bỏ; không báo ô giống nhau', () => {
    const next: RateProgramData = {
      program: { ...prev.program, DocumentNumber: '2518/2026', EffectiveFrom: '2026-12-01' },
      sections: {
        loanTiers: [
          { PackageCode: 'G1', Label: 'Cố định  3 tháng', RateAnnual: 0.062, MinFeeRatio: 0.002 },
          { PackageCode: 'G3', Label: 'Cố định 12 tháng', RateAnnual: 0.075 },
        ],
        prepaymentFees: [{ YearFrom: 1, FeeRatio: 0.03 }],
      },
    };
    const c = diffRateProgram('cho_vay_ngan_han', prev, next);
    expect(c.filter(x => x.section === 'Thông tin chung').map(x => x.field)).toEqual(['Số văn bản', 'Hiệu lực từ']);
    expect(c).toContainEqual({ section: 'Bảng lãi suất cho vay', row: 'G1 · Cố định 3 tháng', field: 'Lãi suất (%/năm)', kind: 'percent', before: 0.065, after: 0.062 });
    expect(c.filter(x => x.row === 'G3 · Cố định 12 tháng').map(x => x.field)).toEqual(['Mã gói', 'Gói / thời gian cố định', 'Lãi suất (%/năm)']);
    expect(c).toContainEqual(expect.objectContaining({ row: 'G2 · Cố định 6 tháng', field: 'Cả dòng', after: null }));
    expect(c.some(x => x.section === 'Phí trả nợ trước hạn')).toBe(false);
  });

  it('chương trình huy động chỉ so các phần của huy động', () => {
    const next: RateProgramData = { program: prev.program, sections: { ...prev.sections, depositTiers: [{ Label: '1 tháng', Channel: 'quay', RateAnnual: 0.04 }] } };
    const c = diffRateProgram('huy_dong', prev, next);
    expect(new Set(c.map(x => x.section))).toEqual(new Set(['Bảng lãi suất tiền gửi']));
    expect(c.find(x => x.field === 'Kênh')?.after).toBe('quay');
  });
});

describe('draftErrors', () => {
  it('báo thiếu cột bắt buộc, phần trăm vượt 100%, số âm, hiệu lực ngược', () => {
    const e = draftErrors('cho_vay_ngan_han', {
      program: { DocumentNumber: 'X', Name: 'Y', EffectiveFrom: '2026-12-01', EffectiveTo: '2026-11-01' },
      sections: { loanTiers: [{ Label: '', RateAnnual: 1.2 }], prepaymentFees: [{ YearFrom: 1, FeeRatio: -0.01 }] },
    });
    expect(e).toEqual([
      'Thông tin chung: hiệu lực đến trước hiệu lực từ.',
      'Bảng lãi suất cho vay, dòng 1: thiếu "Gói / thời gian cố định".',
      'Bảng lãi suất cho vay, dòng 1: "Lãi suất (%/năm)" vượt 100%.',
      'Phí trả nợ trước hạn, dòng 1: "Phí (%)" không được âm.',
    ]);
  });
});

describe('nhập liệu', () => {
  it('phần trăm nhập 8,45 lưu 0,0845 và hiện lại 8,45; gõ sai trả undefined', () => {
    expect(parseDraftInput('percent', '8,45')).toBe(0.0845);
    expect(draftInputText('percent', 0.0845)).toBe('8,45');
    expect(parseDraftInput('int', '12')).toBe(12);
    expect(parseDraftInput('int', '1,5')).toBeUndefined();
    expect(parseDraftInput('money', '1.000.000.000')).toBe(1_000_000_000);
    expect(parseDraftInput('date', '01/12/2026')).toBeUndefined();
    expect(parseDraftInput('text', '  ')).toBeNull();
  });
});

describe('previousVerifiedProgram', () => {
  const p = (Id: number, EffectiveFrom: string, SourceVerified: boolean, Kind = 'cho_vay_ngan_han') =>
    ({ Id, Kind, EffectiveFrom, SourceVerified } as RateProgram);
  it('lấy bản đã xác nhận cùng loại, bắt đầu trước bản nháp, gần nhất', () => {
    const list = [p(1, '2026-06-01', true), p(2, '2026-10-01', true), p(3, '2026-11-01', false), p(4, '2026-11-15', true, 'huy_dong'), p(5, '2026-12-01', false)];
    expect(previousVerifiedProgram(list, list[4])?.Id).toBe(2);
    expect(previousVerifiedProgram(list, p(6, '2026-01-01', false))).toBeNull();
  });
});

describe('lược đồ bảng nháp khớp với CSDL', () => {
  it('PROGRAM_FIELDS không chứa RateFloorAnnual vì cột này chỉ thuộc LoanContracts', () => {
    expect(PROGRAM_FIELDS.map(f => f.key)).not.toContain('RateFloorAnnual');
  });

  it('prepaymentFees không dùng SortOrder và sắp theo cột thật của bảng; các phần còn lại giữ SortOrder', () => {
    const prepay = draftSection('prepaymentFees');
    expect(prepay.hasSortOrder).toBe(false);
    expect(prepay.orderBy).toEqual(['AppliesTo', 'YearFrom', 'Id']);
    expect(prepay.orderBy).not.toContain('SortOrder');

    for (const s of DRAFT_SECTIONS.filter(x => x.id !== 'prepaymentFees')) {
      expect(s.hasSortOrder).toBe(true);
      expect(s.orderBy).toEqual(['SortOrder', 'Id']);
    }
  });
});
