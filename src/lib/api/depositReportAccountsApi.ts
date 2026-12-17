import { supabase } from '../supabase';
import { allPages } from './paging';
import { applyOwnerScope, fetchByCustomerScope, type OwnerScope } from '../ownerScope';
import { getActiveOwnerScope } from '../ownerScopeStore';

export interface DepositReportAccount {
  CustomerId: number | null;
  ReportCif?: string | null;
  ReportName?: string | null;
  Account: string;
  CoreAccount: string;
  BalanceVnd: number;
  InterestPercent: number | null;
  OpenDate: string | null;
  MaturityDate: string | null;
}

export async function depositImportStats(day: string) {
  const { data, error } = await supabase.rpc('deposit_import_stats', { report_day: day });
  if (error) throw new Error(error.message);
  if (!data || !Number.isInteger(data.created) || !Number.isInteger(data.pending)) {
    throw new Error('Thiếu kết quả đối chiếu CRM.');
  }
  return data as { created: number; pending: number };
}

async function readDepositReportAccounts(scope: OwnerScope, ids: number[] | null, before?: string) {
  const table = () => supabase.from('CustomerDepositReportAccounts');
  const owner = scope.kind === 'all' ? '' : ',customer:Customers!inner(OwnerId)';
  const periods = applyOwnerScope(table().select(`Period${owner}` as 'Period').eq('IsCurrent', true), scope, 'customer.OwnerId');
  if (before) periods.lt('Period', before);
  const { data, error } = await (ids ? periods.in('CustomerId', ids) : periods)
    .order('Period', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const period = data.Period as string;
  const accounts = await allPages<DepositReportAccount>((from, to) => {
    const query = applyOwnerScope(table()
      .select(`CustomerId, ReportCif, ReportName, Account, CoreAccount, BalanceVnd, InterestPercent, OpenDate, MaturityDate${owner}` as '*'),
      scope, 'customer.OwnerId');
    return (ids ? query.in('CustomerId', ids) : query).eq('IsCurrent', true).eq('Period', period).order('Account').range(from, to);
  });
  return { period, accounts };
}

export async function fetchDepositReportAccounts(scope: OwnerScope = getActiveOwnerScope(), assignedIds: number[] = [], before?: string) {
  const owned = readDepositReportAccounts(scope, null, before);
  if (scope.kind === 'all' || !assignedIds.length) return owned;
  const [regular, assigned] = await Promise.all([
    owned,
    fetchByCustomerScope(assignedIds, async ids => [await readDepositReportAccounts({ kind: 'all' }, ids, before)]),
  ]);
  const reports = [regular, ...assigned].filter(report => report !== null);
  const period = reports.map(report => report.period).sort().at(-1);
  if (!period) return null;
  const accounts = reports.filter(report => report.period === period).flatMap(report => report.accounts);
  return { period, accounts: [...new Map(accounts.map(account => [account.Account, account])).values()] };
}
