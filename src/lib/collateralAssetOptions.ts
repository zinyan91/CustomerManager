import { COLLATERAL_APPRAISAL_GRADES, defaultLtvForAssetType } from './collateralMath';
import { foldSearch } from './textFold';

export const collateralAssetTypeGroups = [
  {
    label: '🏠 BẤT ĐỘNG SẢN & TÀI SẢN BẢO ĐẢM',
    options: [
      ...COLLATERAL_APPRAISAL_GRADES.map(([value, ltv]) => ({ value, label: `${value} (LTV ${ltv}%)` })),
      { value: 'Tùy chỉnh LTV', label: 'Tùy chỉnh LTV' },
    ],
  },
  {
    label: '🚗 PHƯƠNG TIỆN VẬN TẢI & HÀNG HÓA',
    options: [
      standardOption('Phương tiện vận tải (Ô tô, Xe nâng...)', 'Phương tiện vận tải'),
      standardOption('Máy móc thiết bị, Dây chuyền sản xuất', 'Máy móc thiết bị'),
      standardOption('Hàng hóa, Vật tư kho', 'Hàng hóa, Vật tư kho'),
    ],
  },
  {
    label: 'GIẤY TỜ CÓ GIÁ & SỔ TIẾT KIỆM',
    options: [
      standardOption('Sổ tiết kiệm / Tiền gửi nội bộ', 'Sổ tiết kiệm nội bộ'),
      standardOption('STK khác ngân hàng / Trái phiếu CP', 'STK khác / Trái phiếu CP'),
      standardOption('Giấy tờ có giá khác', 'Giấy tờ có giá khác'),
    ],
  },
  {
    label: '📦 TÀI SẢN KHÁC & QUYỀN TÀI SẢN',
    options: [
      standardOption('Quyền tài sản / Quyền đòi nợ', 'Quyền tài sản / Quyền đòi nợ'),
      { value: 'Tài sản khác (Tùy chỉnh LTV)', label: 'Tài sản khác (Tùy chỉnh LTV)' },
    ],
  },
];

function standardOption(value: string, label: string) {
  return { value, label: `${label} (LTV ${defaultLtvForAssetType(value)}%)` };
}

export const collateralAssetTypeValues = collateralAssetTypeGroups.flatMap(group => group.options.map(option => option.value));

export function matchCollateralAssetType(input: string): string | undefined {
  const value = foldSearch(input.trim().replace(/\s*\(LTV [\d.]+%\)$/, ''));
  return collateralAssetTypeGroups.flatMap(group => group.options).find(option =>
    foldSearch(option.value) === value || foldSearch(option.label.replace(/\s*\(LTV [\d.]+%\)$/, '')) === value
  )?.value;
}

export function resolveCollateralAssetType(assetType?: string | null): string {
  const raw = (assetType ?? '').trim();
  if (!raw) return 'Loại 1';

  const exact = matchCollateralAssetType(raw);
  if (exact) return exact;

  const cleaned = raw
    .replace(/^(BĐS|BDS)\s*-\s*/i, '')
    .replace(/^(BĐS|BDS)\s+/i, '')
    .replace(/\s*\(\s*(?:LTV\s*)?[\d.]+%\s*\)\s*$/i, '')
    .trim();

  if (/^hạn chế/i.test(cleaned) || foldSearch(cleaned).startsWith('han che')) {
    return 'Hạn chế nhận TS';
  }

  const matchedCleaned = matchCollateralAssetType(cleaned);
  if (matchedCleaned) return matchedCleaned;

  return raw;
}
