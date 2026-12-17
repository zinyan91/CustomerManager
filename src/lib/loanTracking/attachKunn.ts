import type { LoanTrackingRow } from '../../types/loanTracking';
import { normalizeCif } from './management';

export type KunnLink = {
  Period: string;
  UnitCode: string;
  Account: string;
  CustomerCode: string;
  kunn: { Id: number; CustomerId: number; ContractNumber: string; customer: { CifKh: string } | null } | null;
};

const key = (unit: string, account: string) => JSON.stringify([unit.trim(), normalizeCif(account)]);

export function attachKunn(rows: LoanTrackingRow[], links: KunnLink[], period: string) {
  const accounts = new Map<string, KunnLink[]>();
  for (const link of links) {
    if (link.Period > period) continue;
    const id = key(link.UnitCode, link.Account);
    const group = accounts.get(id) ?? [];
    group.push(link);
    accounts.set(id, group);
  }
  return rows.map(row => {
    const group = accounts.get(key(row.unitCode, row.account));
    if (!group) return row;
    const current = group.filter(l => l.Period === period);
    const candidates = current.length ? current : group;
    const cif = normalizeCif(row.customerCode);
    const contract = candidates[0].kunn;
    if (!cif || !contract?.ContractNumber?.trim() || !candidates.every(l =>
      l.kunn?.Id === contract.Id && normalizeCif(l.CustomerCode) === cif &&
      normalizeCif(l.kunn.customer?.CifKh ?? '') === cif)) return row;
    return { ...row, kunn: { id: contract.Id, customerId: contract.CustomerId, number: contract.ContractNumber } };
  });
}
