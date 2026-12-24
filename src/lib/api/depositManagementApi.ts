import { supabase } from '../supabase';
import type { Customer } from '../../types';
import { allPages } from './paging';

export async function fetchAssignedDepositCustomers(): Promise<Customer[]> {
  const rows = await allPages<Pick<Customer, 'Id' | 'CifKh' | 'FullName' | 'ManagerCif'>>(
    (from, to) => supabase.rpc('assigned_deposit_customers').order('Id').range(from, to)
  );
  return rows.map(row => ({ ...row, MaritalStatus: '' }));
}

export type DepositRecipient = { Code: string; Name: string; UserId: string };

export async function fetchDepositAssignmentCodes() {
  const rows = await allPages<{ CustomerId: number; OfficerCode: string }>(
    (from, to) => supabase.rpc('deposit_assignment_codes').order('CustomerId').range(from, to)
  );
  return new Map(rows.map(row => [row.CustomerId, row.OfficerCode]));
}

export function fetchDepositRecipients() {
  return allPages<DepositRecipient>((from, to) =>
    supabase.rpc('deposit_transfer_recipients').order('Name').order('Code').range(from, to));
}

export async function transferDepositCustomer(id: number, previous: string | null, recipient: DepositRecipient) {
  const { data, error } = await supabase.rpc('transfer_deposit_customer', {
    p_customer_id: id, p_previous_code: previous, p_new_code: recipient.Code, p_recipient: recipient.UserId,
  });
  if (error) throw new Error(error.message);
  if (data !== recipient.Code) throw new Error('Máy chủ chưa xác nhận người nhận tiền gửi.');
}
