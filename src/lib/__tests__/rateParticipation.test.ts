import { describe, expect, it } from 'vitest';
import { casaHoldAmount, hasCasaAlternative } from '../rateParticipation';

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
});
