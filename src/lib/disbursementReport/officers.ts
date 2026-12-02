/** Tên cán bộ quản lý theo mã nhân viên (MANV_QLTK), đọc từ bảng "LoanOfficers". */
export type OfficerNames = Readonly<Record<string, string>>;

/** Tên cán bộ; không có trong danh mục thì trả lại mã (rỗng thì rỗng). */
export const officerName = (code: string, names: OfficerNames): string => names[code] ?? code;

export interface LoanOfficer {
  code: string;
  name: string;
  updatedAt: string;
}

/** Bỏ khoảng trắng thừa: mã viết liền, tên gộp các khoảng trắng liên tiếp. */
export function normalizeOfficerInput(code: string, name: string): { code: string; name: string } {
  return { code: code.trim(), name: name.trim().replace(/\s+/g, ' ') };
}

/** Lỗi nhập liệu (đã chuẩn hóa); hợp lệ thì null. Khớp ràng buộc của bảng ở migration 89. */
export function officerInputError(code: string, name: string): string | null {
  if (!code) return 'Nhập mã cán bộ.';
  if (!/^[0-9A-Za-z]+$/.test(code)) return 'Mã cán bộ chỉ gồm chữ và số, không dấu, không khoảng trắng.';
  if (!name) return 'Nhập họ tên cán bộ.';
  return null;
}
