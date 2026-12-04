import { calculateSavingsDeposit } from './savingsDeposit';
import { CHANNEL_LABELS, PAYOUT_MODE_LABELS, type RateProgramTier } from './rateQuote';

const amountPattern = '(\\d+(?:[,.]\\d+)?)\\s*(triệu|tỷ|tỉ)(?:\\s+đồng)?';
const subjectPattern = '(quy mô kh|số dư)';
const rangePattern = new RegExp(`^${amountPattern} (<=|≤|<) ${subjectPattern} (<=|≤|<) ${amountPattern}$`);
const boundPattern = new RegExp(`^${subjectPattern} (<=|>=|≤|≥|<|>) ${amountPattern}$`);

function toVnd(value: string, unit: string): number {
  return Number(value.replace(',', '.')) * (unit === 'triệu' ? 1_000_000 : 1_000_000_000);
}

function matchesBound(amount: number, operator: string, bound: number): boolean {
  if (operator === '<') return amount < bound;
  if (operator === '>') return amount > bound;
  if (operator === '≤' || operator === '<=') return amount <= bound;
  return amount >= bound;
}

function matchesBalance(label: string, amount: number, customerTotal: number): boolean {
  if (!label) return true;
  return label.toLowerCase().replace(/\s+/g, ' ').split(/\s*;?\s+hoặc\s+/).some(clause => {
    const range = clause.match(rangePattern);
    if (range) {
      const [, min, minUnit, lowerOp, subject, upperOp, max, maxUnit] = range;
      const balance = subject === 'quy mô kh' ? customerTotal : amount;
      return matchesBound(toVnd(min, minUnit), lowerOp, balance)
        && matchesBound(balance, upperOp, toVnd(max, maxUnit));
    }
    const bound = clause.match(boundPattern);
    return Boolean(bound && matchesBound(
      bound[1] === 'quy mô kh' ? customerTotal : amount, bound[2], toVnd(bound[3], bound[4]),
    ));
  });
}

export function buildSavingsOffers(tiers: RateProgramTier[], amount: number, start: string, existing = 0) {
  return tiers.flatMap(tier => {
    const { Id, Channel, RateAnnual, TenorMonths, PayoutMode } = tier;
    if ((Channel !== 'quay' && Channel !== 'online') || RateAnnual == null || !TenorMonths) return [];
    const condition = (tier.BalanceTierLabel ?? '').trim();
    const requiresCasa = /\bcasa\b/i.test(condition);
    const balanceLabel = requiresCasa ? (condition.split('·')[1] ?? '').trim() : condition;
    if (!matchesBalance(balanceLabel, amount, amount + existing)) return [];
    const result = calculateSavingsDeposit(amount, start, TenorMonths, 'thang', [RateAnnual * 100]);
    if (!result) return [];
    return [{
      id: Id, months: TenorMonths, channel: CHANNEL_LABELS[Channel], rate: RateAnnual,
      payout: PayoutMode ? PAYOUT_MODE_LABELS[PayoutMode] : null,
      condition, requiresCasa, maturity: result.maturity, ...result.deposits[0],
    }];
  }).sort((a, b) => a.months - b.months || Number(a.requiresCasa) - Number(b.requiresCasa));
}
