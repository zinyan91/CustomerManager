import { calcServiceFee, type RateProgram, type RateProgramCondition, type RateProgramTier } from './rateQuote';

export const CASA_HOLD_RATIO = 0.005;
export const CASA_HOLD_MINIMUM = 2_000_000;
export const CASA_HOLD_TERM = 'Từ ngày giải ngân đến hết ngày đáo hạn giấy nhận nợ.';

export function hasCasaAlternative(program?: Pick<RateProgram, 'Kind' | 'DocumentNumber'> | null) {
  return program?.Kind === 'cho_vay_ngan_han'
    && program.DocumentNumber === '3743/2026/TB-TGĐ (ngắn hạn)';
}

export function casaHoldAmount(amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.max(CASA_HOLD_MINIMUM, Math.ceil(amount * CASA_HOLD_RATIO));
}

export function participationConditions(conditions: RateProgramCondition[]) {
  const fee = conditions.find(c => c.Heading === 'Doanh số phí');
  const casa = conditions.find(c => c.Heading === 'Phong tỏa CASA');
  const common = conditions.filter(c => c !== fee && c !== casa && c.Heading !== 'Điều kiện tham gia');
  return { fee, casa, common };
}

export function participationQuote(tiers: RateProgramTier[], conditions: RateProgramCondition[], amount: number) {
  return {
    ...participationConditions(conditions),
    holdAmount: casaHoldAmount(amount),
    rows: tiers.map(tier => ({
      tier,
      feeAmount: amount > 0
        ? calcServiceFee({ disbursementAmount: amount, feeRatio: tier.MinFeeRatio }).feeAmount
        : null,
    })),
  };
}
