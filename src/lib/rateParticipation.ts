import { calcServiceFee, type RateProgram, type RateProgramCondition, type RateProgramTier } from './rateQuote';

export const CASA_HOLD_RATIO = 0.005;
export const CASA_HOLD_MINIMUM = 2_000_000;
export const CASA_HOLD_TERM = 'Từ ngày giải ngân đến hết ngày đáo hạn giấy nhận nợ.';

const LEGACY_CASA_ALTERNATIVE_DOC = '3743/2026/TB-TGĐ (ngắn hạn)';

function normalizeHeading(heading?: string | null): string {
  return (heading || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function isFeeHeading(heading?: string | null): boolean {
  return normalizeHeading(heading) === 'doanh số phí';
}

function isCasaHeading(heading?: string | null): boolean {
  const normalized = normalizeHeading(heading);
  return normalized === 'phong tỏa casa' || normalized === 'phong toả casa';
}

export function hasCasaAlternative(
  program?: (Pick<RateProgram, 'Kind' | 'DocumentNumber'> & { HasCasaAlternative?: boolean | null }) | null,
  conditions?: readonly Pick<RateProgramCondition, 'Heading'>[] | null
): boolean {
  if (program?.Kind !== 'cho_vay_ngan_han') return false;
  if (typeof program.HasCasaAlternative === 'boolean') return program.HasCasaAlternative;
  if (conditions?.some(c => isCasaHeading(c.Heading))) return true;
  return program.DocumentNumber === LEGACY_CASA_ALTERNATIVE_DOC;
}

export function casaHoldAmount(amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.max(CASA_HOLD_MINIMUM, Math.ceil(amount * CASA_HOLD_RATIO));
}

export function participationConditions(conditions: RateProgramCondition[]) {
  const fee = conditions.find(c => isFeeHeading(c.Heading));
  const casa = conditions.find(c => isCasaHeading(c.Heading));
  const common = conditions.filter(c => c !== fee && c !== casa && normalizeHeading(c.Heading) !== 'điều kiện tham gia');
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
