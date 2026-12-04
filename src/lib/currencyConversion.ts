export const FOREIGN_CURRENCIES = {
  USD: 'Đô la Mỹ',
  CAD: 'Đô la Canada',
  TRY: 'Lira Thổ Nhĩ Kỳ',
  ILS: 'Shekel Israel',
  NGN: 'Naira Nigeria',
  JPY: 'Yên Nhật',
  INR: 'Rupee Ấn Độ',
  CNY: 'Nhân dân tệ Trung Quốc',
  MYR: 'Ringgit Malaysia',
  SGD: 'Đô la Singapore',
} as const;

type ForeignCurrency = keyof typeof FOREIGN_CURRENCIES;
export type CurrencyCode = ForeignCurrency;
export type CurrencyRates = Partial<Record<ForeignCurrency, { date: string; rate: number }>>;

export const CURRENCY_CODES = Object.keys(FOREIGN_CURRENCIES) as ForeignCurrency[];

function isForeignCurrency(code: unknown): code is ForeignCurrency {
  return typeof code === 'string' && Object.hasOwn(FOREIGN_CURRENCIES, code);
}

export function parseCurrencyRates(data: unknown, requestedDate: string): CurrencyRates {
  if (!Array.isArray(data)) throw new Error('Nguồn tỷ giá trả về dữ liệu không hợp lệ.');
  const rates: CurrencyRates = {};
  for (const item of data as unknown[]) {
    if (!item || typeof item !== 'object') continue;
    const { base, quote, date, rate } = item as Record<string, unknown>;
    if (base !== 'VND' || !isForeignCurrency(quote) ||
        typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0 ||
        typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > requestedDate) continue;

    const previous = rates[quote];
    if (!previous || date >= previous.date) rates[quote] = { date, rate };
  }
  return rates;
}

export function convertToVnd(amount: number, code: CurrencyCode, rates: CurrencyRates): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const rate = rates[code]?.rate;
  if (!rate) return null;
  const converted = amount / rate;
  return Number.isFinite(converted) && converted <= Number.MAX_SAFE_INTEGER ? converted : null;
}
