import type { Customer } from '../../types';
import type { LoanTrackingRow } from '../../types/loanTracking';
import type { PortfolioKunnRowData } from '../customerPortfolioExport';
import { normalizeCif } from '../loanTracking/management';

export type PortfolioLoan = PortfolioKunnRowData & { account?: string };
export type ExtraAccounts = Map<number, { customer: Customer; rows: LoanTrackingRow[] }>;

export function reconcilePortfolio(loans: PortfolioKunnRowData[], customers: Customer[], rows: LoanTrackingRow[]) {
  const byCif = new Map<string, Customer | null>();
  for (const customer of customers) {
    const cif = normalizeCif(customer.CifKh ?? '');
    if (cif) byCif.set(cif, byCif.has(cif) ? null : customer);
  }
  const byId = new Map(loans.map(loan => [loan.kunn.Id, loan]));
  const linked = new Map<number, LoanTrackingRow | null>();
  const extra: ExtraAccounts = new Map();
  for (const row of rows) {
    const cif = normalizeCif(row.customerCode);
    if (!cif) continue;
    if (row.kunn) {
      const loan = byId.get(row.kunn.id);
      if (!loan || loan.customer.Id !== row.kunn.customerId || normalizeCif(loan.customer.CifKh ?? '') !== cif) continue;
      linked.set(loan.kunn.Id, linked.has(loan.kunn.Id) ? null : row);
    } else {
      const customer = byCif.get(cif);
      if (!customer || (row.convertedBalance ?? 0) <= 0) continue;
      const accounts = extra.get(customer.Id) ?? { customer, rows: [] };
      accounts.rows.push(row);
      extra.set(customer.Id, accounts);
    }
  }
  const merged: PortfolioLoan[] = [];
  for (const loan of loans) {
    const row = linked.get(loan.kunn.Id);
    if (!row) {
      // Khi còn KUNN chưa đối chiếu, cộng thêm tài khoản cùng CIF có thể tính trùng dư nợ.
      extra.delete(loan.customer.Id);
      merged.push(loan);
      continue;
    }
    const currentBalance = row.convertedBalance ?? loan.currentBalance;
    if (currentBalance > 0) merged.push({
      ...loan, currentBalance, account: row.account,
      interestRatePercent: row.rate ?? loan.interestRatePercent,
      kunnDueDate: row.maturity ?? loan.kunnDueDate,
    });
  }
  return { merged, extra };
}
