import { describe, expect, it } from 'vitest';
import { casaHoldAmount, hasCasaAlternative, participationConditions } from '../rateParticipation';

describe('Phong tỏa CASA thay cho doanh số phí', () => {
  it.each([
    [0, null], [-1, null], [100_000_000, 2_000_000], [400_000_000, 2_000_000],
    [400_000_001, 2_000_001], [1_000_000_000, 5_000_000],
  ])('giải ngân %s đồng', (amount, expected) => {
    expect(casaHoldAmount(amount)).toBe(expected);
  });

  it('chỉ áp dụng với 3743 ngắn hạn', () => {
    const program = { Kind: 'cho_vay_ngan_han', DocumentNumber: '3743/2026/TB-TGĐ (ngắn hạn)' } as const;
    expect(hasCasaAlternative(program)).toBe(true);
    expect(hasCasaAlternative({ ...program, Kind: 'cho_vay_trung_dai_han' })).toBe(false);
    expect(hasCasaAlternative({ ...program, DocumentNumber: '3177/2026/TB-TGĐ (ngắn hạn)' })).toBe(false);
  });

  it('nhận diện chương trình ngắn hạn nhân bản sang thông báo kỳ mới qua điều kiện Phong tỏa CASA', () => {
    const cloned = { Kind: 'cho_vay_ngan_han', DocumentNumber: '4200/2026/TB-TGĐ (ngắn hạn)' } as const;
    const casaConditions = [
      { Id: 1, ProgramId: 9, Heading: 'Doanh số phí', Content: 'Thu phí tối thiểu theo từng gói.', SortOrder: 1 },
      { Id: 2, ProgramId: 9, Heading: 'Phong tỏa CASA', Content: 'Phong tỏa 0,5% số tiền giải ngân.', SortOrder: 2 },
      { Id: 3, ProgramId: 9, Heading: 'Phạm vi', Content: 'Áp dụng toàn hệ thống.', SortOrder: 3 },
    ];

    expect(hasCasaAlternative(cloned, casaConditions)).toBe(true);
    expect(hasCasaAlternative(cloned, [{ Heading: 'Phong toả CASA' }])).toBe(true);
    expect(hasCasaAlternative({ ...cloned, Kind: 'cho_vay_trung_dai_han' }, casaConditions)).toBe(false);
    expect(hasCasaAlternative(cloned, [{ Heading: 'Đối tượng áp dụng' }])).toBe(false);

    const parsed = participationConditions(casaConditions);
    expect(parsed.fee?.Id).toBe(1);
    expect(parsed.casa?.Id).toBe(2);
    expect(parsed.common.map(c => c.Id)).toEqual([3]);
  });

  it('tôn trọng cờ cấu trúc HasCasaAlternative nếu có trên chương trình ngắn hạn', () => {
    const program = { Kind: 'cho_vay_ngan_han', DocumentNumber: '5000/2027/TB-TGĐ', HasCasaAlternative: true } as const;
    expect(hasCasaAlternative(program)).toBe(true);
    expect(hasCasaAlternative({ ...program, HasCasaAlternative: false })).toBe(false);
    expect(hasCasaAlternative({ ...program, Kind: 'cho_vay_trung_dai_han' })).toBe(false);
  });
});
