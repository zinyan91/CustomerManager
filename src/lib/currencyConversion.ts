export const FOREIGN_CURRENCIES = {
  USD: 'Đô la Mỹ',
  EUR: 'Euro',
  GBP: 'Bảng Anh',
  JPY: 'Yên Nhật',
  CNY: 'Nhân dân tệ Trung Quốc',
  KRW: 'Won Hàn Quốc',
  AUD: 'Đô la Úc',
  CAD: 'Đô la Canada',
  CHF: 'Franc Thụy Sĩ',
  SGD: 'Đô la Singapore',
  HKD: 'Đô la Hồng Kông',
  TWD: 'Đô la Đài Loan',
  THB: 'Baht Thái Lan',
  MYR: 'Ringgit Malaysia',
  IDR: 'Rupiah Indonesia',
  PHP: 'Peso Philippines',
  INR: 'Rupee Ấn Độ',
  NZD: 'Đô la New Zealand',
  KHR: 'Riel Campuchia',
  LAK: 'Kip Lào',
  SEK: 'Krona Thụy Điển',
  NOK: 'Krone Na Uy',
  DKK: 'Krone Đan Mạch',
  PLN: 'Zloty Ba Lan',
  CZK: 'Koruna Séc',
  HUF: 'Forint Hungary',
  RUB: 'Rúp Nga',
  TRY: 'Lira Thổ Nhĩ Kỳ',
  AED: 'Dirham UAE',
  SAR: 'Riyal Ả Rập Xê Út',
  ILS: 'Shekel Israel',
  BRL: 'Real Brazil',
  MXN: 'Peso Mexico',
  ZAR: 'Rand Nam Phi',
  NGN: 'Naira Nigeria',
} as const;

type ForeignCurrency = keyof typeof FOREIGN_CURRENCIES;
export type CurrencyCode = ForeignCurrency;
export type CurrencyRates = Partial<Record<ForeignCurrency, { date: string; rate: number }>>;

export const CURRENCY_CODES = Object.keys(FOREIGN_CURRENCIES) as ForeignCurrency[];

export const ALL_CURRENCIES = {
  VND: 'Đồng Việt Nam',
  ...FOREIGN_CURRENCIES,
} as const;

export type AllCurrencyCode = keyof typeof ALL_CURRENCIES;
export const ALL_CURRENCY_CODES = Object.keys(ALL_CURRENCIES) as AllCurrencyCode[];

export const CURRENCY_SYMBOLS: Record<AllCurrencyCode, string> = {
  VND: '₫',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  CNY: '¥',
  KRW: '₩',
  AUD: 'A$',
  CAD: 'C$',
  CHF: 'CHF',
  SGD: 'S$',
  HKD: 'HK$',
  TWD: 'NT$',
  THB: '฿',
  MYR: 'RM',
  IDR: 'Rp',
  PHP: '₱',
  INR: '₹',
  NZD: 'NZ$',
  KHR: '៛',
  LAK: '₭',
  SEK: 'kr',
  NOK: 'kr',
  DKK: 'kr',
  PLN: 'zł',
  CZK: 'Kč',
  HUF: 'Ft',
  RUB: '₽',
  TRY: '₺',
  AED: 'د.إ',
  SAR: '﷼',
  ILS: '₪',
  BRL: 'R$',
  MXN: 'Mex$',
  ZAR: 'R',
  NGN: '₦',
};

export const PRESET_TABLE_AMOUNTS = [1, 5, 10, 25, 50, 100, 500, 1000, 5000, 10000] as const;
export const VND_TABLE_AMOUNTS = [10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000] as const;

export function tableAmountsFor(code: AllCurrencyCode): readonly number[] {
  return code === 'VND' ? VND_TABLE_AMOUNTS : PRESET_TABLE_AMOUNTS;
}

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

export function convertCurrency(
  amount: number,
  from: AllCurrencyCode,
  to: AllCurrencyCode,
  rates: CurrencyRates
): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (from === to) return amount;

  let vndAmount: number;
  if (from === 'VND') {
    vndAmount = amount;
  } else {
    const rateFrom = rates[from]?.rate;
    if (!rateFrom) return null;
    vndAmount = amount / rateFrom;
  }

  let result: number;
  if (to === 'VND') {
    result = vndAmount;
  } else {
    const rateTo = rates[to]?.rate;
    if (!rateTo) return null;
    result = vndAmount * rateTo;
  }

  return Number.isFinite(result) && result <= Number.MAX_SAFE_INTEGER ? result : null;
}

export function unitExchangeRate(
  from: AllCurrencyCode,
  to: AllCurrencyCode,
  rates: CurrencyRates
): number | null {
  return convertCurrency(1, from, to, rates);
}

export function quoteDateForPair(
  from: AllCurrencyCode,
  to: AllCurrencyCode,
  rates: CurrencyRates
): string | null {
  const dates: string[] = [];
  if (from !== 'VND' && rates[from]?.date) dates.push(rates[from].date);
  if (to !== 'VND' && rates[to]?.date) dates.push(rates[to].date);
  if (dates.length === 0) return null;
  return dates.sort()[0];
}

export interface CurrencyHistoryPoint {
  date: string;
  rate: number;
}

export type HistoryRangeId = '7D' | '1M' | '3M' | '6M' | '1Y';

export const HISTORY_RANGES: ReadonlyArray<{ id: HistoryRangeId; label: string; days: number }> = [
  { id: '7D', label: '7N', days: 7 },
  { id: '1M', label: '1T', days: 30 },
  { id: '3M', label: '3T', days: 90 },
  { id: '6M', label: '6T', days: 180 },
  { id: '1Y', label: '1N', days: 365 },
];

export function subtractDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const utc = Date.UTC(y, m - 1, d - days);
  const dt = new Date(utc);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function parseCurrencyHistory(
  data: unknown,
  base: AllCurrencyCode,
  quote: AllCurrencyCode
): CurrencyHistoryPoint[] {
  if (!Array.isArray(data)) throw new Error('Dữ liệu lịch sử tỷ giá không hợp lệ.');
  const byDate = new Map<string, number>();
  for (const item of data as unknown[]) {
    if (!item || typeof item !== 'object') continue;
    const { base: b, quote: q, date, rate } = item as Record<string, unknown>;
    if (
      b !== base ||
      q !== quote ||
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof rate !== 'number' ||
      !Number.isFinite(rate) ||
      rate <= 0
    ) {
      continue;
    }
    byDate.set(date, rate);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, rate]) => ({ date, rate }));
}

export interface HistorySummary {
  high: number;
  low: number;
  average: number;
  change: number;
  changePercent: number;
  first: CurrencyHistoryPoint;
  last: CurrencyHistoryPoint;
}

export function summarizeHistory(points: readonly CurrencyHistoryPoint[]): HistorySummary | null {
  if (points.length === 0) return null;
  let high = points[0].rate;
  let low = points[0].rate;
  let sum = 0;
  for (const p of points) {
    if (p.rate > high) high = p.rate;
    if (p.rate < low) low = p.rate;
    sum += p.rate;
  }
  const first = points[0];
  const last = points[points.length - 1];
  const change = last.rate - first.rate;
  const changePercent = first.rate > 0 ? (change / first.rate) * 100 : 0;
  return {
    high,
    low,
    average: sum / points.length,
    change,
    changePercent,
    first,
    last,
  };
}
