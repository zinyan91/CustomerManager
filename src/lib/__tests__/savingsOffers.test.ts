import { expect, it } from 'vitest';
import { buildSavingsOffers } from '../savingsOffers';
import type { RateProgramTier } from '../rateQuote';
import { depositTenorLabel } from '../depositTenorLabel';

const base: RateProgramTier = {
  Id: 1, ProgramId: 1, Label: 'Lãi cuối kỳ', Channel: 'quay', PayoutMode: 'cuoi_ky',
  TenorMonths: 6, RateAnnual: 0.086, SortOrder: 1,
};

it('xét bậc quy mô gồm số dư hiện hữu nhưng tính lãi trên khoản gửi mới', () => {
  const offers = buildSavingsOffers([
    { ...base, BalanceTierLabel: '100 triệu đồng ≤ Quy mô KH < 1 tỷ đồng' },
    { ...base, Id: 2, BalanceTierLabel: '1 tỷ đồng ≤ Quy mô KH < 3 tỷ đồng', TenorMonths: 12, RateAnnual: 0.088 },
    { ...base, Id: 3, BalanceTierLabel: 'Số dư ≥ 1 tỷ đồng' },
  ], 500_000_000, '2026-12-04', 600_000_000);
  expect(offers).toMatchObject([{ id: 2, interest: 44_000_000, total: 544_000_000 }]);
});

it('chỉ ghi khoảng ngày của 3541 cho gói Tuần lễ vàng tại quầy', () => {
  const doc = '3541/2026/TB-TGĐ';
  expect([6, 7, 9, 12].map(months => depositTenorLabel(months, doc, 'quay'))).toEqual([
    '6 tháng (180–239 ngày)', '7 tháng', '9 tháng (270–299 ngày)', '12 tháng (365–425 ngày)',
  ]);
  expect(depositTenorLabel(6, doc, 'online')).toBe('6 tháng');
  expect(depositTenorLabel(6, doc, 'quay', 'Tiết kiệm phong tỏa CASA')).toBe('6 tháng');
});

it('500 triệu vào đúng bậc tại điểm giao, kèm các kỳ hạn online hợp lệ', () => {
  const offers = buildSavingsOffers([
    { ...base, BalanceTierLabel: '200 triệu ≤ Số dư < 500 triệu đồng' },
    { ...base, Id: 2, BalanceTierLabel: '500 triệu ≤ Số dư < 1 tỷ đồng; hoặc 1 tỷ đồng ≤ Quy mô KH < 2 tỷ đồng' },
    { ...base, Id: 3, TenorMonths: 12, Channel: 'online', RateAnnual: 0.09 },
    { ...base, Id: 4, Channel: 'ftp' },
    { ...base, Id: 5, BalanceTierLabel: 'Điều kiện riêng' },
    { ...base, Id: 6, RateAnnual: null },
  ], 500_000_000, '2026-12-04');

  expect(offers.map(offer => offer.id)).toEqual([2, 3]);
  expect(offers[1]).toMatchObject({ maturity: '2027-12-04', interest: 45_000_000, total: 545_000_000 });
});

it('nhận diện quy mô khách hàng và ghi riêng điều kiện phong tỏa CASA', () => {
  const offers = buildSavingsOffers([
    { ...base, BalanceTierLabel: 'Quy mô KH ≥ 5 tỷ đồng' },
    { ...base, Id: 2, BalanceTierLabel: '100 triệu đồng ≤ Quy mô KH < 1 tỷ đồng' },
    { ...base, Id: 3, PayoutMode: 'tra_truoc',
      BalanceTierLabel: 'Tiết kiệm phong tỏa CASA · 100 triệu đồng ≤ Quy mô KH < 1 tỷ đồng' },
  ], 500_000_000, '2026-12-04');
  expect(offers.map(({ id, requiresCasa }) => ({ id, requiresCasa })))
    .toEqual([{ id: 2, requiresCasa: false }, { id: 3, requiresCasa: true }]);
});
