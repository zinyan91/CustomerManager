import type { DepositChannel } from './rateQuote';

const NOTICE_3541 = '3541/2026/TB-TGĐ';
const COUNTER_DAY_RANGES: Partial<Record<number, string>> = {
  6: '180–239 ngày',
  9: '270–299 ngày',
  12: '365–425 ngày',
};

export function depositTenorLabel(
  months: number,
  documentNumber?: string,
  channel?: DepositChannel,
  condition = '',
): string {
  const range = documentNumber === NOTICE_3541 && channel === 'quay' && !/\bcasa\b/i.test(condition)
    ? COUNTER_DAY_RANGES[months]
    : undefined;
  return range ? `${months} tháng (${range})` : `${months} tháng`;
}
