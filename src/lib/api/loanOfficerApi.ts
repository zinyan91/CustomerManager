import { supabase } from '../supabase';
import { buildOfficerNames, type LoanOfficer, type OfficerNames, type StaffDetails } from '../disbursementReport/officers';
import { allPages } from './paging';

const fields = 'Code, Name, UpdatedAt, EmployeeCode, Position, UserId, StaffLevel, UseAccountLevel, RboKpiEnd';
type OfficerRow = {
  Code: string; Name: string; UpdatedAt: string; EmployeeCode: LoanOfficer['employeeCode'];
  Position: LoanOfficer['position']; UserId: string | null; StaffLevel: number | null; UseAccountLevel: boolean; RboKpiEnd: string | null;
};

/** Danh mục cán bộ quản lý (bảng "LoanOfficers"): mã nhân viên → họ tên. */
export async function fetchLoanOfficersAPI(): Promise<OfficerNames> {
  const rows = await allPages<Pick<OfficerRow, 'Code' | 'Name'>>((from, to) =>
    supabase.from('LoanOfficers').select('Code, Name').order('Code').range(from, to));
  return buildOfficerNames(rows.map(r => ({ code: r.Code, name: r.Name })));
}

/** Danh sách cán bộ theo mã, cho trang quản trị. */
export async function listLoanOfficersAPI(): Promise<LoanOfficer[]> {
  const rows = await allPages<OfficerRow>((from, to) =>
    supabase.from('LoanOfficers').select(fields).order('Code').range(from, to));
  return rows.map(toOfficer);
}

const toOfficer = (r: OfficerRow): LoanOfficer =>
  ({ code: r.Code, name: r.Name, updatedAt: r.UpdatedAt, employeeCode: r.EmployeeCode,
    position: r.Position, userId: r.UserId, rboKpiEnd: r.RboKpiEnd, level: r.StaffLevel, useAccountLevel: r.UseAccountLevel });
const staffFields = (details: StaffDetails | undefined) =>
  ({
    ...(details?.employeeCode !== undefined ? { EmployeeCode: details.employeeCode } : {}),
    ...(details?.position !== undefined ? { Position: details.position } : {}),
    ...(details?.level !== undefined ? { StaffLevel: details.level, UseAccountLevel: false } : {}),
    ...(details?.userId !== undefined ? { UserId: details.userId } : {}),
  });

export async function addLoanOfficerAPI(code: string, name: string, details?: StaffDetails): Promise<LoanOfficer> {
  const { data, error } = await supabase.from('LoanOfficers')
    .insert({ Code: code, Name: name, ...staffFields(details) }).select(fields).single();
  if (error) throw new Error(error.code === '23505' ? 'Mã cán bộ hoặc mã nhân sự đã có trong danh mục.' : error.message);
  return toOfficer(data as OfficerRow);
}

/** Sửa tên cán bộ. Không có quyền thì RLS không trả dòng nào: báo rõ thay vì im lặng. */
export async function updateLoanOfficerAPI(code: string, name: string, details?: StaffDetails): Promise<LoanOfficer> {
  const { data, error } = await supabase.from('LoanOfficers')
    .update({ Name: name, ...staffFields(details) }).eq('Code', code).select(fields);
  if (error) throw new Error(error.code === '23505' ? 'Mã nhân sự hoặc tài khoản đã có trong danh mục.' : error.message);
  if (!data || data.length === 0) throw new Error('Chỉ quản trị mới sửa được danh mục cán bộ.');
  return toOfficer(data[0] as OfficerRow);
}

/** Xóa cán bộ khỏi danh mục; báo cáo đã nạp sẽ hiện mã thay tên. */
export async function deleteLoanOfficerAPI(code: string): Promise<void> {
  const { data, error } = await supabase.from('LoanOfficers').delete().eq('Code', code).select('Code');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error('Chỉ quản trị mới xóa được danh mục cán bộ.');
}
