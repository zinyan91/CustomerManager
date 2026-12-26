const ONES = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

const PERIOD_UNITS = ['', 'nghìn', 'triệu'];

export const MAX_SUPPORTED = Number.MAX_SAFE_INTEGER;

function readTriple(value: number, readLeadingZeros: boolean): string {
  const hundreds = Math.floor(value / 100);
  const tens = Math.floor((value % 100) / 10);
  const units = value % 10;
  const parts: string[] = [];

  if (hundreds > 0 || readLeadingZeros) {
    parts.push(`${ONES[hundreds]} trăm`);
  }

  if (tens === 0) {
    if (units > 0) {
      if (hundreds > 0 || readLeadingZeros) parts.push('lẻ');
      parts.push(ONES[units]);
    }
  } else if (tens === 1) {
    parts.push('mười');
    if (units === 5) parts.push('lăm');
    else if (units > 0) parts.push(ONES[units]);
  } else {
    parts.push(`${ONES[tens]} mươi`);
    if (units === 1) parts.push('mốt');
    else if (units === 4) parts.push('tư');
    else if (units === 5) parts.push('lăm');
    else if (units > 0) parts.push(ONES[units]);
  }

  return parts.join(' ');
}

export function numberToVietnameseWords(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) return '';
  if (!isFinite(value)) return '';

  const rounded = Math.round(value);
  if (Math.abs(rounded) > MAX_SUPPORTED) return '';
  if (rounded === 0) return 'không';

  const negative = rounded < 0;
  let remaining = Math.abs(rounded);

  const groups: number[] = [];
  while (remaining > 0) {
    groups.push(remaining % 1000);
    remaining = Math.floor(remaining / 1000);
  }

  const highestIndex = groups.length - 1;
  const spoken: string[] = [];

  for (let i = highestIndex; i >= 0; i--) {
    if (groups[i] !== 0) {
      const text = readTriple(groups[i], i !== highestIndex);
      const unit = PERIOD_UNITS[i % 3] ?? '';
      spoken.push(unit ? `${text} ${unit}` : text);
    }
    if (i === 3 && highestIndex >= 3) {
      spoken.push('tỷ');
    }
  }

  const body = spoken.join(' ').replace(/\s+/g, ' ').trim();
  return negative ? `âm ${body}` : body;
}

export function capitaliseFirst(text: string): string {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function moneyToVietnameseWords(
  value: number | null | undefined,
  options: { currency?: string; capitalise?: boolean } = {}
): string {
  const words = numberToVietnameseWords(value);
  if (!words) return '';
  const currency = options.currency === undefined ? 'đồng' : options.currency;
  const full = currency ? `${words} ${currency}` : words;
  return options.capitalise === false ? full : capitaliseFirst(full);
}

export function parseMoneyText(text: string | null | undefined): number | null {
  if (text === null || text === undefined) return null;
  const trimmed = String(text).trim();
  if (!trimmed) return null;

  const negative = trimmed.startsWith('-');
  const body = negative ? trimmed.slice(1).trim() : trimmed;
  const compact = body.replace(/\s+/g, '').replace(/[^\d.,]/g, '');
  if (!compact || !/\d/.test(compact)) return null;

  let normalized = compact;
  const hasDot = compact.includes('.');
  const hasComma = compact.includes(',');

  if (hasDot && hasComma) {
    if (compact.lastIndexOf('.') > compact.lastIndexOf(',')) {
      normalized = compact.replace(/,/g, '');
    } else {
      normalized = compact.replace(/\./g, '').replace(',', '.');
    }
  } else if (hasDot) {
    const dotCount = (compact.match(/\./g) || []).length;
    if (dotCount > 1) {
      normalized = compact.replace(/\./g, '');
    } else {
      const [before = '', after = ''] = compact.split('.');
      if (after.length === 3 && before !== '' && before !== '0') {
        normalized = compact.replace(/\./g, '');
      }
    }
  } else if (hasComma) {
    const commaCount = (compact.match(/,/g) || []).length;
    if (commaCount > 1) {
      normalized = compact.replace(/,/g, '');
    } else {
      const [before = '', after = ''] = compact.split(',');
      if (after.length === 3 && before !== '' && before !== '0') {
        normalized = compact.replace(/,/g, '');
      } else {
        normalized = compact.replace(',', '.');
      }
    }
  }

  const value = parseFloat(normalized);
  if (!Number.isFinite(value)) return null;
  if (value === 0) return 0;
  return negative ? -value : value;
}

export function moneyTextToWords(
  text: string | null | undefined,
  options?: { currency?: string; capitalise?: boolean }
): string {
  const value = parseMoneyText(text);
  if (value === null) return '';
  return moneyToVietnameseWords(value, options);
}
