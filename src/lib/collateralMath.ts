import type { Collateral } from '../types';
import { parseAnyDate, formatAssetType, todayIso } from './utils';

export const ASSET_TYPE_LTV: ReadonlyArray<readonly [string, number]> = [
  ['Loại 1', 80],
  ['Loại 2', 70],
  ['Loại 3', 60],
  ['Loại 4', 55],
  ['Hạn chế nhận TS', 0],
  ['Sổ tiết kiệm ngoại tệ', 90],
  ['Sổ tiết kiệm khác', 90],
  ['Sổ tiết kiệm', 100],
  ['STK khác', 90],
  ['STK ngoại tệ', 90],
  ['STK', 100],
  ['Tiền gửi / STK ngoại tệ', 90],
  ['Tiền gửi ngoại tệ', 90],
  ['Tiền gửi khác', 90],
  ['Tiền gửi / STK', 100],
  ['Tiền gửi / Sổ tiết kiệm', 100],
  ['Tiền gửi', 100],
  ['Giấy tờ', 80],
  ['Phương tiện', 70],
  ['Máy móc', 60],
  ['Hàng hóa', 50],
  ['Quyền tài sản', 50],
];

/** Các loại tài sản chọn được trên form TSĐB: giá trị lưu vào CSDL và nhãn hiển thị. */
export const COLLATERAL_ASSET_TYPES: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'Bất động sản đất ở', label: 'Bất động sản đất ở' },
  { value: 'Bất động sản khác', label: 'Bất động sản khác' },
  { value: 'Phương tiện vận tải', label: 'Phương tiện vận tải' },
  { value: 'Tiền gửi / STK', label: 'Tiền gửi / Sổ tiết kiệm' },
  { value: 'Máy móc thiết bị', label: 'Máy móc thiết bị' },
  { value: 'Khác', label: 'Tài sản khác' },
];

export const COLLATERAL_APPRAISAL_GRADES = ASSET_TYPE_LTV.filter(([name]) => /^Loại [1-4]$/.test(name) || name === 'Hạn chế nhận TS');

/** Chữ AI hay người dùng gõ thành một loại tài sản hợp lệ của form; không nhận ra thì "Khác". */
export function normalizeAssetTypeInput(input?: string | null): string {
  const text = (input ?? '').trim();
  if (!text) return 'Khác';
  const exact = COLLATERAL_ASSET_TYPES.find((t) => t.value.toLowerCase() === text.toLowerCase() || t.label.toLowerCase() === text.toLowerCase());
  if (exact) return exact.value;
  const lower = text.toLowerCase();
  if (/tiết kiệm|tiet kiem|tiền gửi|tien gui|stk|giấy tờ có giá|giay to co gia|chứng chỉ tiền gửi/.test(lower)) return 'Tiền gửi / STK';
  if (/xe |ô tô|o to|oto|phương tiện|phuong tien|tàu|tau |vận tải/.test(` ${lower} `)) return 'Phương tiện vận tải';
  if (/máy|may moc|thiết bị|thiet bi/.test(lower)) return 'Máy móc thiết bị';
  if (/đất ở|dat o|nhà ở|nha o|nhà|căn hộ|can ho|chung cư|chung cu|quyền sử dụng đất|quyen su dung dat/.test(lower)) return 'Bất động sản đất ở';
  if (/bất động sản|bat dong san|bđs|bds|đất|dat |thửa/.test(lower)) return 'Bất động sản khác';
  return 'Khác';
}

export function defaultLtvForAssetType(assetType?: string | null): number {
  if (!assetType) return 80;

  const cleaned = assetType
    .replace(/^(BĐS|BDS)\s*-\s*/i, '')
    .replace(/^(BĐS|BDS)\s+/i, '')
    .trim();

  if (/^hạn chế/i.test(cleaned)) return 0;

  const lower = cleaned.toLowerCase();
  for (const [name, ltv] of ASSET_TYPE_LTV) {
    if (lower === name.toLowerCase()) return ltv;
  }
  for (const [name, ltv] of ASSET_TYPE_LTV) {
    if (lower.startsWith(name.toLowerCase())) return ltv;
  }
  return 80;
}

export const CREDIT_CAPACITY_ASSET_OPTIONS: Record<string, { label: string; assetType: string; ltv: number }> = {
  cat1: { label: 'Bất động sản Loại 1 (Vị trí đẹp, mặt tiền hẻm rộng)', assetType: 'Loại 1', ltv: defaultLtvForAssetType('Loại 1') / 100 },
  cat2: { label: 'Bất động sản Loại 2 (Hẻm nhỏ, ô tô vào được)', assetType: 'Loại 2', ltv: defaultLtvForAssetType('Loại 2') / 100 },
  cat3: { label: 'Bất động sản Loại 3 (Hẻm xe máy, ngõ sâu)', assetType: 'Loại 3', ltv: defaultLtvForAssetType('Loại 3') / 100 },
  cat4: { label: 'Bất động sản Loại 4 (Hạn chế giao dịch/ngoại thành)', assetType: 'Loại 4', ltv: defaultLtvForAssetType('Loại 4') / 100 },
  vehicle: { label: 'Phương tiện vận tải / Ô tô / Xe cơ giới', assetType: 'Phương tiện', ltv: defaultLtvForAssetType('Phương tiện') / 100 },
  stkInternal: { label: 'Sổ tiết kiệm / Tiền gửi cùng hệ thống', assetType: 'Sổ tiết kiệm', ltv: defaultLtvForAssetType('Sổ tiết kiệm') / 100 },
  stkExternal: { label: 'Sổ tiết kiệm khác hệ thống / Ngoại tệ', assetType: 'Sổ tiết kiệm khác', ltv: defaultLtvForAssetType('Sổ tiết kiệm khác') / 100 },
  other: { label: 'Tài sản bảo đảm khác', assetType: 'Quyền tài sản', ltv: defaultLtvForAssetType('Quyền tài sản') / 100 },
};

export function getEffectiveLtv(c?: Pick<Collateral, 'LtvPercent' | 'AssetType'> | null): number {
  if (!c) return 80;
  if (c.LtvPercent !== undefined && c.LtvPercent !== null && !isNaN(c.LtvPercent)) {
    return c.LtvPercent;
  }
  return defaultLtvForAssetType(c.AssetType);
}

export function isRestrictedAsset(assetType?: string | null): boolean {
  return defaultLtvForAssetType(assetType) === 0;
}

export function isLtvException(c?: Pick<Collateral, 'LtvPercent' | 'AssetType'> | null): boolean {
  if (!c) return false;
  return isRestrictedAsset(c.AssetType) && getEffectiveLtv(c) > 0;
}

export function collateralValue(c?: Pick<Collateral, 'AppraisedValue' | 'Value'> | null): number {
  if (!c) return 0;
  return c.AppraisedValue || c.Value || 0;
}

export function maxLoanFromCollateral(c?: Pick<Collateral, 'LtvPercent' | 'AssetType' | 'AppraisedValue' | 'Value'> | null): number {
  if (!c) return 0;
  return collateralValue(c) * getEffectiveLtv(c) / 100;
}

export const CARD_STK_LTV_PERCENT = 90;

export function isSavingsPassbook(assetType?: string | null): boolean {
  if (!assetType) return false;
  const cleaned = assetType.replace(/^(BĐS|BDS)\s*-?\s*/i, '').trim().toLowerCase();
  return cleaned.startsWith('sổ tiết kiệm')
    || cleaned.startsWith('stk')
    || cleaned.startsWith('tiền gửi');
}

export const APPRAISAL_TENOR_DEFAULT_MONTHS = 12;
export const APPRAISAL_WARN_DAYS = 60;

export type AppraisalStatus = 'valid' | 'expiring_soon' | 'expired' | 'missing';

function toIso(v?: string | null): string | null {
  const p = parseAnyDate(v);
  if (!p) return null;
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export function appraisalExpiryDate(c?: Pick<Collateral, 'AppraisalDate' | 'AppraisalTenorMonths'> | null): string | null {
  if (!c) return null;
  const start = parseAnyDate(c.AppraisalDate);
  if (!start) return null;
  const months = c.AppraisalTenorMonths && c.AppraisalTenorMonths > 0
    ? c.AppraisalTenorMonths
    : APPRAISAL_TENOR_DEFAULT_MONTHS;
  const totalMonths = start.month - 1 + Number(months);
  const year = start.year + Math.floor(totalMonths / 12);
  const monthIdx = totalMonths % 12;
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const day = Math.min(start.day, daysInMonth);
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function appraisalStatus(
  c?: Pick<Collateral, 'AppraisalDate' | 'AppraisalTenorMonths'> | null,
  todayStr?: string,
  warnDays: number = APPRAISAL_WARN_DAYS
): AppraisalStatus {
  const expiry = appraisalExpiryDate(c);
  const today = toIso(todayStr) ?? todayIso();
  if (!expiry) return 'missing';
  if (expiry < today) return 'expired';

  const e = parseAnyDate(expiry)!;
  const t = parseAnyDate(today)!;
  const days = Math.round(
    (Date.UTC(e.year, e.month - 1, e.day) - Date.UTC(t.year, t.month - 1, t.day)) / 86400000
  );
  return days <= warnDays ? 'expiring_soon' : 'valid';
}

export function isAppraisalUsable(
  c?: Pick<Collateral, 'AppraisalDate' | 'AppraisalTenorMonths'> | null,
  todayStr?: string
): boolean {
  const st = appraisalStatus(c, todayStr);
  return st === 'valid' || st === 'expiring_soon';
}

export function usableCapacity(c?: Collateral | null, todayStr?: string): number {
  if (!c) return 0;
  return isAppraisalUsable(c, todayStr) ? maxLoanFromCollateral(c) : 0;
}

export function totalUsableCapacity(
  collaterals?: (Collateral | null | undefined)[] | null, todayStr?: string
): number {
  if (!collaterals) return 0;
  return collaterals.reduce((sum, c) => sum + usableCapacity(c, todayStr), 0);
}

export function cardProductCap(c?: Collateral | null, todayStr?: string): number | null {
  if (!c || !isSavingsPassbook(c.AssetType)) return null;
  if (!isAppraisalUsable(c, todayStr)) return 0;
  return collateralValue(c) * CARD_STK_LTV_PERCENT / 100;
}

export function assetClassLabel(assetType?: string | null): string {
  const cleaned = formatAssetType(assetType).replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (/^hạn chế/i.test(cleaned)) return 'Hạn chế';
  return cleaned;
}
