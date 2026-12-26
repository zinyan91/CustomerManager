export type NumberStyle = 'vi' | 'en' | 'space';
export type TimeFormat = '24h' | '12h';

export interface FormatSettings {
  numberStyle: NumberStyle;
  decimalDigits: number;
  percentDigits: number;
  timeFormat: TimeFormat;
  autoGroupMoneyInput: boolean;
}

export const DEFAULT_FORMAT_SETTINGS: FormatSettings = {
  numberStyle: 'vi',
  decimalDigits: 2,
  percentDigits: 2,
  timeFormat: '24h',
  autoGroupMoneyInput: true,
};

export const STORAGE_KEYS = {
  numberStyle: 'app_number_style',
  decimalDigits: 'app_decimal_digits',
  percentDigits: 'app_percent_digits',
  timeFormat: 'app_time_format',
  autoGroupMoneyInput: 'app_auto_group_money',
} as const;

export interface NumberSeparators {
  group: string;
  decimal: string;
}

export const NUMBER_SEPARATORS: Record<NumberStyle, NumberSeparators> = {
  vi: { group: '.', decimal: ',' },
  en: { group: ',', decimal: '.' },
  space: { group: ' ', decimal: ',' },
};

export const MAX_DIGITS = 6;

function clampDigits(value: unknown): number | null {
  const n = typeof value === 'number' ? value : parseInt(String(value), 10);
  if (isNaN(n)) return null;
  return Math.min(MAX_DIGITS, Math.max(0, Math.trunc(n)));
}

let cached: FormatSettings | null = null;

export function loadFormatSettings(): FormatSettings {
  if (cached) return cached;
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_FORMAT_SETTINGS;

    const style = localStorage.getItem(STORAGE_KEYS.numberStyle);
    const time = localStorage.getItem(STORAGE_KEYS.timeFormat);
    const dec = clampDigits(localStorage.getItem(STORAGE_KEYS.decimalDigits));
    const pct = clampDigits(localStorage.getItem(STORAGE_KEYS.percentDigits));
    const auto = localStorage.getItem(STORAGE_KEYS.autoGroupMoneyInput);

    cached = {
      numberStyle: style === 'en' || style === 'space' || style === 'vi'
        ? style
        : DEFAULT_FORMAT_SETTINGS.numberStyle,
      decimalDigits: dec === null ? DEFAULT_FORMAT_SETTINGS.decimalDigits : dec,
      percentDigits: pct === null ? DEFAULT_FORMAT_SETTINGS.percentDigits : pct,
      timeFormat: time === '12h' || time === '24h'
        ? time
        : DEFAULT_FORMAT_SETTINGS.timeFormat,
      autoGroupMoneyInput: auto === null
        ? DEFAULT_FORMAT_SETTINGS.autoGroupMoneyInput
        : auto !== 'false',
    };
    return cached;
  } catch {
    return DEFAULT_FORMAT_SETTINGS;
  }
}

export function saveFormatSettings(patch: Partial<FormatSettings>): FormatSettings {
  const next = { ...loadFormatSettings(), ...patch };
  if (patch.decimalDigits !== undefined) {
    next.decimalDigits = clampDigits(patch.decimalDigits) ?? DEFAULT_FORMAT_SETTINGS.decimalDigits;
  }
  if (patch.percentDigits !== undefined) {
    next.percentDigits = clampDigits(patch.percentDigits) ?? DEFAULT_FORMAT_SETTINGS.percentDigits;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.numberStyle, next.numberStyle);
      localStorage.setItem(STORAGE_KEYS.decimalDigits, String(next.decimalDigits));
      localStorage.setItem(STORAGE_KEYS.percentDigits, String(next.percentDigits));
      localStorage.setItem(STORAGE_KEYS.timeFormat, next.timeFormat);
      localStorage.setItem(STORAGE_KEYS.autoGroupMoneyInput, String(next.autoGroupMoneyInput));
    }
  } catch {}
  cached = next;
  return next;
}

export function resetFormatSettingsCache(): void {
  cached = null;
}

export function groupInteger(digits: string, groupSep: string): string {
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, groupSep);
}

export function formatNumberWith(
  value: number | null | undefined,
  digits: number,
  style: NumberStyle
): string {
  if (value === null || value === undefined || isNaN(value)) return '';
  const sep = NUMBER_SEPARATORS[style] ?? NUMBER_SEPARATORS.vi;
  const safeDigits = clampDigits(digits) ?? 0;

  const negative = value < 0;
  const fixed = Math.abs(value).toFixed(safeDigits);
  const [intPart, fracPart] = fixed.split('.');

  const grouped = groupInteger(intPart, sep.group);
  const body = fracPart ? `${grouped}${sep.decimal}${fracPart}` : grouped;
  return negative ? `-${body}` : body;
}

export function formatMoneyWith(
  value: number | null | undefined,
  settings: FormatSettings = loadFormatSettings()
): string {
  if (value === null || value === undefined || isNaN(value)) return '';
  return formatNumberWith(value, 0, settings.numberStyle);
}

/**
 * Nhóm lại chuỗi tiền (VNĐ, số nguyên) đã nhập/lưu theo kiểu số đang cài.
 * Chỉ đọc chữ số nên chuỗi lưu bằng dấu cũ (100.000 hay 100,000) đều ra cùng kết quả.
 */
export function formatMoneyTextWith(
  text: string | null | undefined,
  settings: FormatSettings = loadFormatSettings()
): string {
  const raw = text ?? '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return raw;
  return groupInteger(digits.replace(/^0+(?=\d)/, ''), NUMBER_SEPARATORS[settings.numberStyle].group);
}

/** Số lượng: tối đa 3 chữ số thập phân, không in số 0 thừa. */
export function formatQuantityWith(
  value: number | null | undefined,
  settings: FormatSettings = loadFormatSettings()
): string {
  if (value === null || value === undefined || isNaN(value)) return '';
  const rounded = Math.round(value * 1000) / 1000;
  const fraction = String(rounded).split('.')[1] ?? '';
  return formatNumberWith(rounded, fraction.length, settings.numberStyle);
}

export function formatDecimalWith(
  value: number | null | undefined,
  settings: FormatSettings = loadFormatSettings()
): string {
  return formatNumberWith(value, settings.decimalDigits, settings.numberStyle);
}

export function formatPercentWith(
  ratio: number | null | undefined,
  settings: FormatSettings = loadFormatSettings()
): string {
  if (ratio === null || ratio === undefined || isNaN(ratio)) return '';
  return `${formatNumberWith(ratio * 100, settings.percentDigits, settings.numberStyle)}%`;
}

export function formatPercentPointsWith(
  points: number | null | undefined,
  settings: FormatSettings = loadFormatSettings()
): string {
  if (points === null || points === undefined || isNaN(points)) return '';
  return formatPercentWith(points / 100, settings);
}

export function formatDecimalMoneyWith(
  value: number | null | undefined,
  settings: FormatSettings = loadFormatSettings(),
  maxDecimals: number = 4
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  const safeDecimals = clampDigits(maxDecimals) ?? 4;
  const factor = Math.pow(10, safeDecimals);
  const rounded = Math.round(value * factor) / factor;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const fixed = Math.abs(normalized).toFixed(safeDecimals);
  const trimmed = safeDecimals > 0
    ? fixed.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '')
    : fixed;
  const [intPart, fracPart] = trimmed.split('.');
  const sep = NUMBER_SEPARATORS[settings.numberStyle] ?? NUMBER_SEPARATORS.vi;
  const grouped = settings.autoGroupMoneyInput ? groupInteger(intPart, sep.group) : intPart;
  const body = fracPart ? `${grouped}${sep.decimal}${fracPart}` : grouped;
  return normalized < 0 ? `-${body}` : body;
}

export function formatTimeWith(
  value: Date | string | null | undefined,
  settings: FormatSettings = loadFormatSettings()
): string {
  if (value === null || value === undefined || value === '') return '';

  let hours: number;
  let minutes: number;

  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    hours = value.getHours();
    minutes = value.getMinutes();
  } else {
    const match = String(value).match(/(\d{1,2}):(\d{2})/);
    if (!match) return '';
    hours = parseInt(match[1], 10);
    minutes = parseInt(match[2], 10);
  }

  if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return '';
  }

  const mm = String(minutes).padStart(2, '0');
  if (settings.timeFormat === '24h') {
    return `${String(hours).padStart(2, '0')}:${mm}`;
  }

  const suffix = hours < 12 ? 'AM' : 'PM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(h12).padStart(2, '0')}:${mm} ${suffix}`;
}

export function parseNumberWith(
  value: string | number | null | undefined,
  style: NumberStyle = loadFormatSettings().numberStyle
): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return isNaN(value) ? 0 : value;

  const s = String(value).trim();
  if (!s) return 0;

  const hasDot = s.includes('.');
  const hasComma = s.includes(',');
  const hasSpace = /\s/.test(s);

  let cleaned = s;

  if (hasSpace) {
    cleaned = cleaned.replace(/\s+/g, '');
  }

  if (hasDot && hasComma) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastDot > lastComma) {
      cleaned = cleaned.replace(/,/g, '');
    } else {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    }
  } else if (hasDot) {
    const dotCount = (cleaned.match(/\./g) || []).length;
    if (dotCount > 1) {
      cleaned = cleaned.replace(/\./g, '');
    } else {
      const [beforeDot = '', afterDot = ''] = cleaned.split('.');
      const intDigits = beforeDot.replace(/^-/, '');
      if (style !== 'en' && afterDot.length === 3 && intDigits !== '0' && intDigits !== '') {
        cleaned = cleaned.replace(/\./g, '');
      }
    }
  } else if (hasComma) {
    const commaCount = (cleaned.match(/,/g) || []).length;
    if (commaCount > 1) {
      cleaned = cleaned.replace(/,/g, '');
    } else {
      const [beforeComma = '', afterComma = ''] = cleaned.split(',');
      const intDigits = beforeComma.replace(/^-/, '');
      if (style === 'en' && afterComma.length === 3 && intDigits !== '0' && intDigits !== '') {
        cleaned = cleaned.replace(/,/g, '');
      } else {
        cleaned = cleaned.replace(',', '.');
      }
    }
  }

  cleaned = cleaned.replace(/[^\d.-]/g, '');
  const n = parseFloat(cleaned);
  return isNaN(n) ? 0 : n;
}

export function parseMoneyWith(
  value: string | number | null | undefined,
  settings: FormatSettings = loadFormatSettings()
): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return isNaN(value) ? 0 : Math.round(value);

  const s = String(value).trim();
  if (!s) return 0;

  const n = parseNumberWith(s, settings.numberStyle);
  return Math.round(n);
}

export const NUMBER_STYLE_SAMPLES: Record<NumberStyle, string> = {
  vi: '1.234.567,89',
  en: '1,234,567.89',
  space: '1 234 567,89',
};

