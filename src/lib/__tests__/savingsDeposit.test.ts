import { describe, expect, it } from 'vitest';
import { calculateSavingsDeposit, getVietbankDepositRates } from '../savingsDeposit';
import type { RateProgramTier } from '../rateQuote';

describe('tính lãi tiết kiệm cuối kỳ', () => {
  it('so sánh lãi theo số ngày thực tế và giữ nguyên tiền gốc mỗi bên', () => {
    const result = calculateSavingsDeposit(100_000_000, '2026-01-31', 1, 'thang', [5, 6]);
    expect(result).toEqual({
      maturity: '2026-02-28',
      days: 28,
      deposits: [
        { interest: 383_562, total: 100_383_562 },
        { interest: 460_274, total: 100_460_274 },
      ],
      difference: 76_712,
      winner: 1,
    });
  });

  it('chỉ ra ngân hàng A nếu A có lãi cao hơn', () => {
    expect(calculateSavingsDeposit(100_000_000, '2026-01-01', 365, 'ngay', [6, 5]))
      .toMatchObject({ difference: 1_000_000, winner: 0 });
  });

  it('chấp nhận lãi 0% và xử lý hai khoản lãi bằng nhau', () => {
    expect(calculateSavingsDeposit(1_000_000, '2026-01-01', 1, 'thang', [0, 0]))
      .toMatchObject({ difference: 0, winner: null });
    expect(calculateSavingsDeposit(1_000_000, '2026-01-01', 1, 'thang', [0])?.deposits)
      .toEqual([{ interest: 0, total: 1_000_000 }]);
  });

  it('loại dữ liệu chưa hợp lệ', () => {
    expect(calculateSavingsDeposit(0, '2026-01-01', 1, 'thang', [5])).toBeNull();
    expect(calculateSavingsDeposit(1_000_000, '2026-02-31', 1, 'thang', [5])).toBeNull();
    expect(calculateSavingsDeposit(1_000_000, '2026-01-01', 1.5, 'thang', [5])).toBeNull();
    expect(calculateSavingsDeposit(1_000_000, '2026-01-01', 1, 'thang', [5, NaN])).toBeNull();
  });
});

it('lấy đủ hình thức trả lãi đúng kỳ hạn tại quầy và online', () => {
  const tier: RateProgramTier = {
    Id: 1, ProgramId: 1, Label: '12 tháng', TenorMonths: 12,
    PayoutMode: 'cuoi_ky', Channel: 'quay', RateAnnual: 0.065, SortOrder: 1,
  };
  const tiers: RateProgramTier[] = [
    tier,
    { ...tier, Id: 2, Channel: 'online', RateAnnual: 0.07 },
    { ...tier, Id: 3, Channel: 'ftp' },
    { ...tier, Id: 4, PayoutMode: 'hang_thang' },
    { ...tier, Id: 5, TenorMonths: 6 },
    { ...tier, Id: 6, BalanceTierLabel: 'Bậc 2', RateAnnual: null },
    { ...tier, Id: 7, PayoutMode: 'hang_quy' },
    { ...tier, Id: 8, PayoutMode: 'tra_truoc' },
  ];
  expect(getVietbankDepositRates(tiers, 1, 'nam')).toEqual([
    { id: 1, rate: 6.5, label: 'Tại quầy · Lãi cuối kỳ' },
    { id: 2, rate: 7, label: 'Online · Lãi cuối kỳ' },
    { id: 4, rate: 6.5, label: 'Tại quầy · Lãi hàng tháng' },
    { id: 7, rate: 6.5, label: 'Tại quầy · Lãi hàng quý' },
    { id: 8, rate: 6.5, label: 'Tại quầy · Lãi trả trước' },
  ]);
  expect(getVietbankDepositRates(tiers, 365, 'ngay')).toEqual([]);
});
