import {
  FOREIGN_CURRENCIES,
  parseCurrencyHistory,
  parseCurrencyRates,
  type AllCurrencyCode,
  type CurrencyHistoryPoint,
} from '../currencyConversion';

export async function fetchCurrencyRates(date: string, signal: AbortSignal) {
  const query = new URLSearchParams({
    date,
    base: 'VND',
    quotes: Object.keys(FOREIGN_CURRENCIES).join(','),
  });
  const response = await fetch(`https://api.frankfurter.dev/v2/rates?${query}`, { signal });
  if (!response.ok) throw new Error(`Không tải được tỷ giá từ Frankfurter (HTTP ${response.status}).`);
  return parseCurrencyRates(await response.json(), date);
}

export async function fetchCurrencyHistory(
  fromCode: AllCurrencyCode,
  toCode: AllCurrencyCode,
  fromDate: string,
  toDate: string,
  signal: AbortSignal
): Promise<CurrencyHistoryPoint[]> {
  if (fromCode === toCode) return [];
  const query = new URLSearchParams({
    from: fromDate,
    to: toDate,
    base: fromCode,
    quotes: toCode,
  });
  const response = await fetch(`https://api.frankfurter.dev/v2/rates?${query}`, { signal });
  if (!response.ok) throw new Error(`Không tải được lịch sử tỷ giá (HTTP ${response.status}).`);
  return parseCurrencyHistory(await response.json(), fromCode, toCode);
}
