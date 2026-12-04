import { FOREIGN_CURRENCIES, parseCurrencyRates } from '../currencyConversion';

export async function fetchCurrencyRates(date: string, signal: AbortSignal) {
  const query = new URLSearchParams({
    date, base: 'VND', quotes: Object.keys(FOREIGN_CURRENCIES).join(','),
  });
  const response = await fetch(`https://api.frankfurter.dev/v2/rates?${query}`, { signal });
  if (!response.ok) throw new Error(`Không tải được tỷ giá từ Frankfurter (HTTP ${response.status}).`);
  return parseCurrencyRates(await response.json(), date);
}
