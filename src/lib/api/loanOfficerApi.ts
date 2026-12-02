import { supabase } from '../supabase';
import type { LoanOfficer, OfficerNames } from '../disbursementReport/officers';

/** Danh mục cán bộ quản lý (bảng "LoanOfficers"): mã nhân viên → họ tên. */
export async function fetchLoanOfficersAPI(): Promise<OfficerNames> {
  const list = await listLoanOfficersAPI();
  return Object.fromEntries(list.map(o => [o.code, o.name]));
}

/** Danh sách cán bộ theo mã, cho trang quản trị. */
export async function listLoanOfficersAPI(): Promise<LoanOfficer[]> {
  const { data, error } = await supabase.from('LoanOfficers').select('Code, Name, UpdatedAt').order('Code');
  if (error) throw new Error(error.message);
  return (data ?? []).map(r => ({ code: r.Code as string, name: r.Name as string, updatedAt: r.UpdatedAt as string }));
}

const toOfficer = (r: { Code: unknown; Name: unknown; UpdatedAt: unknown }): LoanOfficer =>
  ({ code: r.Code as string, name: r.Name as string, updatedAt: r.UpdatedAt as string });

/** Thêm cán bộ. Trùng mã thì báo rõ. RLS chỉ cho admin. */
export async function addLoanOfficerAPI(code: string, name: string): Promise<LoanOfficer> {
  const { data, error } = await supabase.from('LoanOfficers').insert({ Code: code, Name: name }).select('Code, Name, UpdatedAt').single();
  if (error) throw new Error(error.code === '23505' ? `Mã ${code} đã có trong danh mục.` : error.message);
  return toOfficer(data);
}

/** Sửa tên cán bộ. Không có quyền thì RLS không trả dòng nào: báo rõ thay vì im lặng. */
export async function renameLoanOfficerAPI(code: string, name: string): Promise<LoanOfficer> {
  const { data, error } = await supabase.from('LoanOfficers').update({ Name: name }).eq('Code', code).select('Code, Name, UpdatedAt');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error('Chỉ quản trị mới sửa được danh mục cán bộ.');
  return toOfficer(data[0]);
}

/** Xóa cán bộ khỏi danh mục; báo cáo đã nạp sẽ hiện mã thay tên. */
export async function deleteLoanOfficerAPI(code: string): Promise<void> {
  const { data, error } = await supabase.from('LoanOfficers').delete().eq('Code', code).select('Code');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error('Chỉ quản trị mới xóa được danh mục cán bộ.');
}
