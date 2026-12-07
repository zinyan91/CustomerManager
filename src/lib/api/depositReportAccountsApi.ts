import { supabase } from '../supabase';
import { allPages } from './paging';
import { applyOwnerScope, type OwnerScope } from '../ownerScope';
import { getActiveOwnerScope } from '../ownerScopeStore';

export interface DepositReportAccount {
  CustomerId: number;
  Account: string;
  CoreAccount: string;
  BalanceVnd: number;
  InterestPercent: number | null;
  OpenDate: string | null;
  MaturityDate: string | null;
}

export async function fetchDepositReportAccounts(scope: OwnerScope = getActiveOwnerScope()) {
  const table = () => supabase.from('CustomerDepositReportAccounts');
  const owner = scope.kind === 'all' ? '' : ',customer:Customers!inner(OwnerId)';
  const { data, error } = await applyOwnerScope(table().select(`Period${owner}` as 'Period'), scope, 'customer.OwnerId')
    .order('Period', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const period = data.Period as string;
  const accounts = await allPages<DepositReportAccount>((from, to) => applyOwnerScope(table()
    .select(`CustomerId, Account, CoreAccount, BalanceVnd, InterestPercent, OpenDate, MaturityDate${owner}` as '*'),
    scope, 'customer.OwnerId').eq('Period', period).order('Account').range(from, to));
  return { period, accounts };
}
