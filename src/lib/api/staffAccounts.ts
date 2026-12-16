import { supabase } from '../supabase';
import { allPages } from './paging';
import type { AdminUser } from '../userAdmin';

export type StaffAccount = Pick<AdminUser, 'id' | 'fullName' | 'role' | 'employeeCode' | 'rboLevel' | 'email'>;

export async function listStaffAccounts(): Promise<StaffAccount[]> {
  const rows = await allPages<Omit<StaffAccount, 'email'>>((from, to) =>
    supabase.rpc('report_staff_directory').order('id').range(from, to));
  return rows.map(row => ({ ...row, email: null }));
}
