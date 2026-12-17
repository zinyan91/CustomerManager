import { normalizeIssuePlace } from './documentOptions';
import { foldSearch, stripDiacritics } from './textFold';
import type { Collateral, Customer } from '../types';
import { appraisalExpiryDate } from './collateralMath';
import { validateNationalId, validatePhone } from './customerValidation';
import type { ExtractedCollateral, ExtractedCustomer } from './ai/creditExtract';

/** Khách hàng mới theo đúng các trường form khách hàng lưu (họ tên viết hoa như form). */
export function customerToCreate(c: ExtractedCustomer): Partial<Customer> {
  const married = c.maritalStatus === 'Đã kết hôn';
  return {
    CifKh: c.cif.trim(),
    FullName: c.fullName.trim().toUpperCase(),
    NationalId: c.nationalId || null,
    IdCardIssueDate: c.idCardIssueDate || null,
    IdCardIssuePlace: normalizeIssuePlace(c.idCardIssuePlace) || null,
    Phone: c.phone || null,
    Email: c.email || null,
    BirthDate: c.birthDate || null,
    TemporaryAddress: c.temporaryAddress || null,
    SpouseBirthDate: c.spouseBirthDate || null,
    SpouseIdCardIssueDate: c.spouseIdCardIssueDate || null,
    SpouseIdCardIssuePlace: normalizeIssuePlace(c.spouseIdCardIssuePlace) || null,
    KhlqAddress: c.spouseAddress || null,
    SpouseTemporaryAddress: c.spouseTemporaryAddress || null,
    Address: c.address || null,
    MaritalStatus: c.maritalStatus,
    KhlqRelationship: married && c.spouseName ? 'Vợ / Chồng' : 'Không có KHLQ',
    SpouseName: c.spouseName.trim().toUpperCase() || null,
    SpouseNationalId: c.spouseNationalId || null,
    SpousePhone: c.spousePhone || null,
    ...(c.monthlyIncome !== null ? { MonthlyIncome: c.monthlyIncome } : {}),
  };
}

export function swapIdentityHolders(c: ExtractedCustomer): ExtractedCustomer {
  return {
    ...c, cif: '', email: '', accountNumber: '', monthlyIncome: null,
    fullName: c.spouseName, spouseName: c.fullName,
    nationalId: c.spouseNationalId, spouseNationalId: c.nationalId,
    phone: c.spousePhone, spousePhone: c.phone,
    birthDate: c.spouseBirthDate, spouseBirthDate: c.birthDate,
    address: c.spouseAddress ?? '', spouseAddress: c.address,
    temporaryAddress: c.spouseTemporaryAddress, spouseTemporaryAddress: c.temporaryAddress,
    idCardIssueDate: c.spouseIdCardIssueDate ?? '', spouseIdCardIssueDate: c.idCardIssueDate,
    idCardIssuePlace: c.spouseIdCardIssuePlace ?? '', spouseIdCardIssuePlace: c.idCardIssuePlace,
  };
}

const isBlank = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || v === 0;

export interface BlankFill {
  patch: Partial<Customer>;
  /** Tên các ô được điền, để báo cho người dùng. */
  labels: string[];
}

/**
 * Tình trạng hôn nhân và quan hệ KHLQ chỉ đổi khi khách hàng chưa có người phụ thuộc nào được ghi.
 */
export function fillCustomerBlanks(existing: Customer, ext: ExtractedCustomer): BlankFill {
  const patch: Partial<Customer> = {};
  const labels: string[] = [];
  const put = <K extends keyof Customer>(key: K, value: Customer[K] | null, label: string) => {
    if (value === null || value === undefined || value === '' || !isBlank(existing[key])) return;
    patch[key] = value;
    labels.push(label);
  };

  const name = ext.fullName.trim().replace(/\s+/g, ' ').normalize('NFC').toUpperCase();
  if (name && stripDiacritics(name) !== name && stripDiacritics(existing.FullName) === existing.FullName &&
      foldSearch(existing.FullName) === foldSearch(name) &&
      (!ext.cif || !existing.CifKh || existing.CifKh.trim() === ext.cif.trim()) &&
      (!ext.nationalId || !existing.NationalId || existing.NationalId.replace(/\s/g, '') === ext.nationalId)) {
    patch.FullName = name;
    labels.push('Họ tên');
  }

  put('NationalId', ext.nationalId || null, 'Số CCCD');
  put('IdCardIssueDate', ext.idCardIssueDate || null, 'Ngày cấp CCCD');
  put('IdCardIssuePlace', normalizeIssuePlace(ext.idCardIssuePlace), 'Nơi cấp CCCD');
  put('Phone', ext.phone || null, 'Số điện thoại');
  put('Email', ext.email || null, 'Email');
  put('BirthDate', ext.birthDate, 'Ngày sinh');
  put('TemporaryAddress', ext.temporaryAddress, 'Địa chỉ tạm trú');
  put('Address', ext.address || null, 'Địa chỉ');
  if (ext.monthlyIncome !== null) put('MonthlyIncome', ext.monthlyIncome, 'Thu nhập');

  const samePerson = foldSearch(existing.SpouseName ?? '') === foldSearch(ext.spouseName) ||
    Boolean(ext.spouseNationalId && existing.SpouseNationalId === ext.spouseNationalId);
  const conflict = existing.SpouseNationalId && ext.spouseNationalId && existing.SpouseNationalId !== ext.spouseNationalId;
  if (conflict || (existing.SpouseName && !samePerson) ||
      (existing.KhlqRelationship && !['Vợ / Chồng', 'Không có KHLQ', 'Vợ', 'Chồng'].includes(existing.KhlqRelationship))) {
    return { patch, labels };
  }
  if (ext.spouseName && isBlank(existing.SpouseName)) {
    patch.SpouseName = ext.spouseName.trim().toUpperCase();
    patch.MaritalStatus = 'Đã kết hôn';
    patch.KhlqRelationship = existing.KhlqRelationship && existing.KhlqRelationship !== 'Không có KHLQ' ? existing.KhlqRelationship : 'Vợ / Chồng';
    labels.push('Vợ / Chồng');
  }
  if (ext.spouseName) {
    put('SpouseBirthDate', ext.spouseBirthDate, 'Ngày sinh hôn phối');
    put('SpouseIdCardIssueDate', ext.spouseIdCardIssueDate, 'Ngày cấp CCCD hôn phối');
    put('SpouseIdCardIssuePlace', normalizeIssuePlace(ext.spouseIdCardIssuePlace), 'Nơi cấp CCCD hôn phối');
    put('KhlqAddress', ext.spouseAddress, 'Thường trú hôn phối');
    put('SpouseTemporaryAddress', ext.spouseTemporaryAddress, 'Tạm trú hôn phối');
    put('SpouseNationalId', ext.spouseNationalId || null, 'CCCD vợ/chồng');
    put('SpousePhone', ext.spousePhone || null, 'SĐT vợ/chồng');
  }
  return { patch, labels };
}

/** Lỗi nhập liệu trước khi ghi; null nếu hợp lệ. `matched` = khách hàng đã có trong hệ thống. */
export function validateCreditIntake(customer: ExtractedCustomer, collaterals: ExtractedCollateral[], matched: boolean, valuation = false): string | null {
  if (valuation && !matched) return 'Nhập CIF hoặc CCCD của khách hàng đã có.';
  if (valuation && !collaterals.length) return 'Chưa có tài sản để lưu.';
  if (!matched) {
    if (!customer.fullName.trim()) return 'Nhập họ tên khách hàng.';
    if (!customer.cif.trim()) return 'Nhập mã CIF khách hàng (hệ thống bắt buộc, hồ sơ này chưa nêu).';
  }
  const id = validateNationalId(customer.nationalId, 'Số CCCD');
  if (id) return id;
  const phone = validatePhone(customer.phone, 'Số điện thoại');
  if (phone) return phone;
  if (customer.spouseNationalId) {
    if (customer.spouseNationalId === customer.nationalId) return 'Hai người trùng số CCCD. Kiểm tra lại hồ sơ.';
    const spouse = validateNationalId(customer.spouseNationalId, 'CCCD vợ/chồng');
    if (spouse) return spouse;
  }
  if (matched && !customer.cif.trim() && !customer.nationalId.trim() && collaterals.length === 0) return 'Không có gì để ghi.';
  for (const [i, c] of collaterals.entries()) {
    const label = `Tài sản ${i + 1}`;
    if (c.appraisedValue === null || c.appraisedValue <= 0) return `${label}: nhập giá trị định giá.`;
    if (valuation && !c.assetCode.trim()) return `${label}: nhập mã tài sản.`;
    if (!c.assetType) return `${label}: chọn loại tài sản.`;
    if (c.ltvPercent < 0 || c.ltvPercent > 100) return `${label}: tỷ lệ LTV phải từ 0 đến 100.`;
  }
  return null;
}

export function intakeSpouseName(scanned: string, linked?: Customer) {
  if (scanned.trim()) return scanned.trim();
  const relation = foldSearch(linked?.KhlqRelationship);
  if (/^(vo|chong|vo\s*\/\s*chong)$/.test(relation) || (!relation && linked?.MaritalStatus === 'Đã kết hôn')) {
    return linked?.SpouseName?.trim() ?? '';
  }
  return '';
}

function ownerKey(name: string) {
  return foldSearch(name).replace(/^(?:ong|ba|anh|chi)[:.]?\s+/, '');
}

export function ownerDiffers(ownerName: string, borrowerName: string, spouseName = ''): boolean {
  const family = new Set([borrowerName, spouseName].map(ownerKey).filter(Boolean));
  if (!family.size) return false;
  return ownerName.split(/[-–—,;/&+\n]|\s+(?:và|va|and)\s+/iu)
    .map(ownerKey)
    .some(name => name !== '' && !family.has(name));
}

/** Tài sản bảo đảm theo đúng các trường form định giá TSĐB lưu. */
export function collateralToSave(customerId: number, c: ExtractedCollateral): Partial<Collateral> {
  const expiry = appraisalExpiryDate({ AppraisalDate: c.appraisalDate || null, AppraisalTenorMonths: c.tenorMonths });
  return {
    CustomerId: customerId,
    AssetCode: c.assetCode.trim() || null,
    AssetType: c.assetType,
    Address: c.address.trim() || null,
    ...(c.newAddress?.trim() ? { NewAddress: c.newAddress.trim() } : {}),
    AppraisedValue: c.appraisedValue ?? 0,
    Value: c.appraisedValue ?? 0,
    LtvPercent: c.ltvPercent,
    AppraisalDate: c.appraisalDate || null,
    AppraisalTenorMonths: c.tenorMonths,
    AppraisalExpiryDate: c.appraisalDate ? expiry : null,
    Note: c.note.trim() || null,
  };
}
