import type { Customer } from '../types';
import type { ExtractedCollateral } from './ai/creditExtract';

const labels = {
  CifKh: 'CIF', FullName: 'Họ tên', BirthDate: 'Ngày sinh', NationalId: 'CCCD',
  IdCardIssueDate: 'Ngày cấp CCCD', IdCardIssuePlace: 'Nơi cấp CCCD',
  Address: 'Thường trú', TemporaryAddress: 'Tạm trú', Phone: 'Điện thoại',
  Email: 'Email', MonthlyIncome: 'Thu nhập', MaritalStatus: 'Tình trạng hôn nhân',
  SpouseName: 'Họ tên hôn phối', SpouseBirthDate: 'Ngày sinh hôn phối',
  SpouseNationalId: 'CCCD hôn phối', SpouseIdCardIssueDate: 'Ngày cấp CCCD hôn phối',
  SpouseIdCardIssuePlace: 'Nơi cấp CCCD hôn phối', KhlqAddress: 'Thường trú hôn phối',
  SpouseTemporaryAddress: 'Tạm trú hôn phối', SpousePhone: 'Điện thoại hôn phối',
} satisfies Partial<Record<keyof Customer, string>>;

function date(value?: string | null) {
  return value?.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$3/$2/$1');
}

function money(value?: number | null) {
  return value == null ? '' : value.toLocaleString('vi-VN') + ' ₫';
}

function rows(values: Record<string, string | number | null | undefined>) {
  return Object.entries(values).flatMap(([label, value]) =>
    value == null || !String(value).trim() ? [] : [{ label, value: String(value).trim() }]);
}

export function creditReceipt(written: Partial<Customer>, assets: ExtractedCollateral[], saved: boolean[]) {
  const customer = rows(Object.fromEntries((Object.keys(labels) as (keyof typeof labels)[]).map(key => {
    const value = written[key];
    return [labels[key], key === 'MonthlyIncome' ? money(written.MonthlyIncome)
      : key.endsWith('Date') ? date(String(value ?? '')) : value];
  })));
  const collaterals = assets.flatMap((asset, i) => !saved[i] ? [] : [{
    title: 'Tài sản ' + (i + 1),
    fields: rows({
      'Mã chứng thư': asset.assetCode, 'Loại tài sản': asset.assetType,
      'Địa chỉ': asset.address, 'Địa chỉ mới': asset.newAddress,
      'Giá trị định giá': money(asset.appraisedValue), 'Ngày định giá': date(asset.appraisalDate),
      'Hiệu lực': asset.tenorMonths + ' tháng', 'Tỷ lệ LTV': asset.ltvPercent + '%', 'Ghi chú': asset.note,
    }),
  }]);
  return { customer, collaterals };
}
