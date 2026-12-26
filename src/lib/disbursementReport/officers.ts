/** Tên cán bộ quản lý theo mã nhân viên (MANV_QLTK), đọc từ bảng "LoanOfficers". */
export type OfficerNames = Readonly<Record<string, string>>;

/** Tên cán bộ; không có trong danh mục thì trả lại mã (rỗng thì rỗng). */
export const officerName = (code: string, names: OfficerNames): string => names[code] ?? code;

export function buildOfficerNames(officers: readonly Pick<LoanOfficer, 'code' | 'name'>[]): OfficerNames {
  const names: Record<string, string> = Object.fromEntries(officers.map(o => [o.code, o.name]));
  const counts = new Map<string, number>();
  const normalized = officers.filter(o => /^\d+$/.test(o.code))
    .map(o => ({ ...o, code: o.code.replace(/^0+(?=\d)/, '') }));
  for (const o of normalized) counts.set(o.code, (counts.get(o.code) ?? 0) + 1);
  for (const o of normalized) if (counts.get(o.code) === 1) names[o.code] ??= o.name;
  return names;
}

export const STAFF_POSITIONS = {
  srbo: 'Trưởng nhóm bán hàng KHCN',
  rbo_staff: 'Nhân viên kinh doanh',
  rbo_specialist: 'Chuyên viên kinh doanh',
  controller: 'Trưởng bộ phận DVKH',
  teller_cashier: 'Giao dịch viên kiêm quỹ',
  pfc: 'Chuyên viên tư vấn tài chính cá nhân (PFC)',
} as const;

export type StaffPosition = keyof typeof STAFF_POSITIONS;
export type StaffGroup = 'business' | 'transactions';

export function staffGroup(position?: StaffPosition | null): StaffGroup {
  return position === 'controller' || position === 'teller_cashier' ? 'transactions' : 'business';
}

export interface StaffDetails {
  level?: number | null;
  useAccountLevel?: boolean;
  employeeCode?: string | null;
  position?: StaffPosition | null;
  userId?: string | null;
}

export interface LoanOfficer extends StaffDetails {
  rboKpiEnd?: string | null;
  code: string;
  name: string;
  updatedAt: string;
}

/** Bỏ khoảng trắng thừa: mã viết liền, tên gộp các khoảng trắng liên tiếp. */
export function normalizeOfficerInput(code: string, name: string): { code: string; name: string } {
  return { code: code.trim(), name: name.trim().replace(/\s+/g, ' ') };
}

/** Lỗi nhập liệu (đã chuẩn hóa); hợp lệ thì null. Khớp ràng buộc của bảng ở migration 89. */
export function officerInputError(code: string, name: string, employeeCode?: string | null): string | null {
  if (!code) return 'Nhập mã cán bộ.';
  if (!/^[0-9A-Za-z]+$/.test(code)) return 'Mã cán bộ chỉ gồm chữ và số, không dấu, không khoảng trắng.';
  if (!name) return 'Nhập họ tên cán bộ.';
  if (employeeCode && !/^[0-9A-Za-z_-]{1,32}$/.test(employeeCode)) return 'Mã nhân sự chỉ gồm chữ, số, dấu gạch nối hoặc gạch dưới, tối đa 32 ký tự.';
  return null;
}
