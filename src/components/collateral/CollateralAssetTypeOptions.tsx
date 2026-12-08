import { COLLATERAL_APPRAISAL_GRADES, defaultLtvForAssetType } from '../../lib/collateralMath';

const groups = [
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

export function CollateralAssetTypeOptions({ currentValue }: { currentValue: string }) {
  const known = groups.some(group => group.options.some(option => option.value === currentValue));

  return (
    <>
      {!currentValue && <option value="">Chọn loại tài sản</option>}
      {currentValue && !known && <option value={currentValue}>{currentValue}</option>}
      {groups.map(group => (
        <optgroup key={group.label} label={group.label}>
          {group.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </optgroup>
      ))}
    </>
  );
}
