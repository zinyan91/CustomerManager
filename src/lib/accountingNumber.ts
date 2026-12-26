import { formatNumberWith } from './formatSettings';

export function parseAccountingInteger(raw: string | number | null | undefined): number {
  if (raw === null || raw === undefined) return 0;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return 0;
    const rounded = Math.round(raw);
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  let s = String(raw).trim();
  if (!s) return 0;

  let negative = false;
  const parenMatch = s.match(/^\((.*)\)$/);
  if (parenMatch) {
    negative = true;
    s = parenMatch[1].trim();
  }

  if (/^[-−–]/.test(s)) {
    negative = true;
    s = s.replace(/^[-−–]+/, '').trim();
  }

  s = s.replace(/\s+/g, '');

  const hasDot = s.includes('.');
  const hasComma = s.includes(',');

  let value: number;
  if (hasDot && hasComma) {
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastComma > lastDot) {
      const afterComma = s.slice(lastComma + 1).replace(/\D/g, '');
      if (afterComma.length > 0 && afterComma.length <= 2) {
        const normalized = s.replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '');
        value = Math.round(parseFloat(normalized) || 0);
      } else {
        value = parseInt(s.replace(/\D/g, ''), 10) || 0;
      }
    } else {
      const afterDot = s.slice(lastDot + 1).replace(/\D/g, '');
      if (afterDot.length > 0 && afterDot.length <= 2) {
        const normalized = s.replace(/,/g, '').replace(/[^\d.]/g, '');
        value = Math.round(parseFloat(normalized) || 0);
      } else {
        value = parseInt(s.replace(/\D/g, ''), 10) || 0;
      }
    }
  } else {
    const digits = s.replace(/\D/g, '');
    value = digits ? parseInt(digits, 10) : 0;
  }

  if (!Number.isFinite(value) || value === 0) return 0;
  return negative ? -value : value;
}

export function sanitizeAccountingInput(raw: string): string {
  const trimmedLeft = raw.replace(/^\s+/, '');
  const normalizedMinus = trimmedLeft.replace(/^[−–]/, '-');
  if (normalizedMinus.startsWith('(')) {
    return normalizedMinus.replace(/[^\d.,\s()]/g, '');
  }
  const isNegative = normalizedMinus.startsWith('-');
  const body = (isNegative ? normalizedMinus.slice(1) : normalizedMinus).replace(/[^\d.,\s]/g, '');
  return isNegative ? `-${body}` : body;
}

export function formatAccountingInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  const rounded = Math.round(value);
  if (rounded === 0) return '';
  return formatNumberWith(rounded, 0, 'vi');
}

export function formatAccountingDisplay(
  value: number | null | undefined,
  zeroFallback: string = '-'
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return zeroFallback;
  const rounded = Math.round(value);
  if (rounded === 0) return zeroFallback;
  return formatNumberWith(rounded, 0, 'vi');
}
