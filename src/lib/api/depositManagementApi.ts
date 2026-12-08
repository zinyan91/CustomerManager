import { supabase } from '../supabase';
import type { Customer } from '../../types';
import { allPages } from './paging';

export async function fetchAssignedDepositCustomers(): Promise<Customer[]> {
  const rows = await allPages<Pick<Customer, 'Id' | 'CifKh' | 'FullName' | 'ManagerCif'>>(
    (from, to) => supabase.rpc('assigned_deposit_customers').order('Id').range(from, to)
  );
  return rows.map(row => ({ ...row, MaritalStatus: '' }));
}
