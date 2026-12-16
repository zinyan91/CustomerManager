import type { Customer } from '../../types';
import { foldSearch } from '../textFold';

export function matchIntake(rows: Customer[], input: Partial<Customer>): { customer?: Customer; error?: string } {
  const name = foldSearch(input.FullName);
  const id = input.NationalId?.replace(/\s/g, '');
  const cif = input.CifKh?.trim();
  const named = rows.filter(c => name && foldSearch(c.FullName) === name);
  const matched = rows.filter(c => c.Id === input.Id ||
    (id && c.NationalId?.replace(/\s/g, '') === id) || (cif && c.CifKh?.trim() === cif));
  if (matched.length > 1 || (named.length > 1 && !matched.length)) {
    return { error: 'Có nhiều khách hàng trùng thông tin. Cần đối chiếu lại căn cước.' };
  }
  const customer = matched[0] ?? named[0];
  if (customer?.CifKh?.trim()) return { error: 'Khách hàng đã có CIF. Giữ nguyên hồ sơ.' };
  if ((input.Id != null && customer?.Id !== input.Id) ||
      (customer && name && !named.includes(customer)) ||
      (customer?.NationalId?.trim() && id && customer.NationalId.replace(/\s/g, '') !== id)) {
    return { error: 'Họ tên hoặc số căn cước không khớp với hồ sơ. Cần kiểm tra lại.' };
  }
  if (!name && !customer) return { error: 'Cần họ tên để tạo khách hàng.' };
  return { customer };
}

export function missingFields(input: Partial<Customer>, customer: Customer) {
  return Object.fromEntries(Object.entries(input).filter(([key, value]) =>
    key !== 'Id' && key !== 'FullName' && String(value ?? '').trim() &&
    !String(customer[key as keyof Customer] ?? '').trim()
  ));
}
