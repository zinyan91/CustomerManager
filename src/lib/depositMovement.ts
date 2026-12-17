import type { DepositReportAccount } from './api/depositReportAccountsApi';
import type { SavingsPortfolioRow } from './savingsPortfolio';

export const depositLabels = {
  new: 'Gửi mới', existing: 'Hiện hữu', renewed: 'Có dấu hiệu tái tục', unknown: 'Chưa xác định',
} as const;
export type DepositKind = keyof typeof depositLabels;
export type DepositSnapshot = { period: string; accounts: DepositReportAccount[] };

function classify(current: DepositReportAccount, old: DepositReportAccount | undefined, from: string, to: string): DepositKind {
  const { OpenDate: opened, MaturityDate: end } = current;
  if (!opened || !end || opened > to || end < to || from >= to) return 'unknown';
  if (!old) return opened > from ? 'new' : 'unknown';
  const sameCustomer = old.CustomerId !== null && current.CustomerId !== null
    ? old.CustomerId === current.CustomerId
    : !!current.ReportCif && old.ReportCif === current.ReportCif;
  if (!sameCustomer || old.OpenDate !== opened || opened > from || !old.MaturityDate) return 'unknown';
  if (end === old.MaturityDate) return 'existing';
  if (old.MaturityDate > from && old.MaturityDate <= to && end > old.MaturityDate) return 'renewed';
  return 'unknown';
}

export function classifyDeposits(rows: SavingsPortfolioRow[], current: DepositSnapshot, previous: DepositSnapshot) {
  const prior = new Map(previous.accounts.map(a => [a.Account, a]));
  const byNumber = new Map(current.accounts.map(a => [a.Account, a]));
  return rows.map(row => {
    const account = byNumber.get(row.number);
    const depositKind: DepositKind = account && row.id === 'report-' + account.Account
      ? classify(account, prior.get(account.Account), previous.period, current.period) : 'unknown';
    return { ...row, depositKind };
  });
}
