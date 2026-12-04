import { diffDays } from './calcMath';
import { buildDepositRateRows, CHANNEL_LABELS, PAYOUT_MODE_LABELS, type RateProgramTier } from './rateQuote';
import { accruedInterest, addTenor, type TenorUnit } from './stkPledge';

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export function calculateSavingsDeposit(
  principal: number,
  start: string,
  tenor: number,
  unit: TenorUnit,
  rates: [number] | [number, number],
) {
  if (!Number.isSafeInteger(principal) || principal <= 0 || !isCalendarDate(start)
      || !Number.isSafeInteger(tenor) || tenor <= 0
      || rates.some(rate => !Number.isFinite(rate) || rate < 0)) return null;

  const maturity = addTenor(start, tenor, unit);
  if (!isCalendarDate(maturity)) return null;
  const days = diffDays(start, maturity);
  if (days <= 0) return null;

  const deposits = rates.map(rate => {
    const interest = accruedInterest(principal, rate / 100, days);
    return { interest, total: principal + interest };
  });
  if (deposits.some(deposit => !Number.isSafeInteger(deposit.total))) return null;

  const [first, second] = deposits;
  const gap = second ? first.interest - second.interest : 0;
  const winner = gap === 0 ? null : gap > 0 ? 0 : 1;
  return { maturity, days, deposits, difference: Math.abs(gap), winner };
}

export function getVietbankDepositRates(tiers: RateProgramTier[], tenor: number, unit: TenorUnit) {
  if (unit !== 'thang' && unit !== 'nam') return [];
  const months = unit === 'nam' ? tenor * 12 : tenor;

  return buildDepositRateRows(tiers)
    .filter(row => row.tenorMonths === months)
    .flatMap(row => (['quay', 'online'] as const).flatMap(channel => {
      const rate = row.byChannel[channel];
      const id = row.tierIdByChannel[channel];
      if (rate == null || id === undefined || !Number.isFinite(rate) || rate < 0) return [];
      return [{
        id,
        label: [
          CHANNEL_LABELS[channel],
          row.balanceTierLabel,
          row.payoutMode && PAYOUT_MODE_LABELS[row.payoutMode],
        ].filter(Boolean).join(' · '),
        rate: Number((rate * 100).toPrecision(15)),
      }];
    }));
}
