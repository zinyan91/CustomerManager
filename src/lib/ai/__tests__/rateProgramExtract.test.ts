import { describe, it, expect } from 'vitest';
import { buildRateCheckPrompt, buildRateExtractionPrompt, parseRateCheck, parseRateExtraction } from '../rateProgramExtract';

const loanJson = {
  kind: 'cho_vay_trung_dai_han',
  program: { DocumentNumber: ' 2518/2026/TB-BĐH ', Name: 'Ưu đãi nhà ở', EffectiveFrom: '2026-12-01', EffectiveTo: '01/03/2027', QuotaVnd: '5.000.000.000.000', FloatingSpreadAnnual: '3,5' },
  loanTiers: [
    { Label: 'Cố định 6 tháng', FixedMonths: '6', RateAnnual: 8.45, MinFeeRatio: null },
    { Label: null, RateAnnual: null },
  ],
  prepaymentFees: [{ YearFrom: 1, YearTo: 3, FeeRatio: '2%' }],
  depositTiers: [{ Label: '6 tháng', RateAnnual: 5 }],
  uncertain: ['Bảng phí dòng 2 mờ'],
};

describe('parseRateExtraction', () => {
  it('đổi phần trăm sang thập phân, tiền bỏ dấu chấm, ngày sai khuôn thành trống, bỏ dòng rỗng', () => {
    const r = parseRateExtraction('```json\n' + JSON.stringify(loanJson) + '\n```');
    expect(r.kind).toBe('cho_vay_trung_dai_han');
    expect(r.data.program.DocumentNumber).toBe('2518/2026/TB-BĐH');
    expect(r.data.program.QuotaVnd).toBe(5_000_000_000_000);
    expect(r.data.program.FloatingSpreadAnnual).toBeCloseTo(0.035, 10);
    expect(r.data.program.EffectiveTo).toBeNull();
    expect(r.data.sections.loanTiers).toHaveLength(1);
    expect(r.data.sections.loanTiers![0]).toMatchObject({ Label: 'Cố định 6 tháng', FixedMonths: 6, RateAnnual: 0.0845, MinFeeRatio: null });
    expect(r.data.sections.prepaymentFees![0].FeeRatio).toBe(0.02);
    expect(r.uncertain).toEqual(['Bảng phí dòng 2 mờ']);
  });

  it('chỉ giữ các phần của đúng loại chương trình', () => {
    const r = parseRateExtraction(JSON.stringify(loanJson));
    expect(r.data.sections.depositTiers).toBeUndefined();
    expect(r.data.sections.authorities).toBeUndefined();
  });

  it('loại không hợp lệ hoặc JSON hỏng thì báo lỗi tiếng Việt', () => {
    expect(() => parseRateExtraction(JSON.stringify({ kind: 'khac' }))).toThrow(/không xác định được/);
    expect(() => parseRateExtraction('không phải json')).toThrow(/không đọc được/);
  });
});

describe('câu lệnh', () => {
  it('câu lệnh trích có đủ các phần và dặn ghi phần trăm như văn bản', () => {
    const p = buildRateExtractionPrompt();
    for (const id of ['loanTiers', 'depositTiers', 'prepaymentFees', 'feeOptions', 'authorities', 'conditions']) expect(p).toContain(`"${id}"`);
    expect(p).toContain('8,45% → 8.45');
  });

  it('câu lệnh soát lại đưa phần trăm về dạng văn bản để AI so', () => {
    const r = parseRateExtraction(JSON.stringify(loanJson));
    const p = buildRateCheckPrompt(r);
    expect(p).toContain('"RateAnnual":8.45');
    expect(p).not.toContain('0.0845');
  });
});

describe('parseRateCheck', () => {
  it('đọc danh sách chỗ lệch, khớp hết thì rỗng', () => {
    expect(parseRateCheck('{"issues":[]}')).toEqual([]);
    expect(parseRateCheck('{"issues":[{"where":"Bảng lãi, dòng 1","document":"8,5","extracted":"8.45"}]}'))
      .toEqual([{ where: 'Bảng lãi, dòng 1', document: '8,5', extracted: '8.45' }]);
  });
  it('sai khuôn thì báo lỗi', () => {
    expect(() => parseRateCheck('{"ok":true}')).toThrow(/soát lại/);
  });
});
