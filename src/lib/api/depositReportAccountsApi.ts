import { supabase } from '../supabase';
import { allPages } from './paging';

export interface DepositReportAccount {
  Account: string;
  CoreAccount: string;
  BalanceVnd: number;
  InterestPercent: number | null;
  OpenDate: string | null;
  MaturityDate: string | null;
}

export async function fetchDepositReportAccounts(customerId: number) {
  const table = () => supabase.from('CustomerDepositReportAccounts');
  const { data, error } = await table().select('Period').eq('CustomerId', customerId)
    .order('Period', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const period = data.Period as string;
  const accounts = await allPages<DepositReportAccount>((from, to) => table()
    .select('Account, CoreAccount, BalanceVnd, InterestPercent, OpenDate, MaturityDate')
    .eq('CustomerId', customerId).eq('Period', period).order('Account').range(from, to));
  return { period, accounts };
}

export type CustomerDepositAccountReport = NonNullable<Awaited<ReturnType<typeof fetchDepositReportAccounts>>>;
