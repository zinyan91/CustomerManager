import type { Customer } from '../types';
import { staffGroup, type LoanOfficer } from './disbursementReport/officers';
import { normalizeCif } from './loanTracking/management';

export function transactionOfficers(officers: LoanOfficer[]) {
  return officers.filter(officer => staffGroup(officer.position) === 'transactions')
    .sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.code.localeCompare(b.code));
}

export function depositManagersByCustomer(customers: Customer[], officers: LoanOfficer[]) {
  const exact = new Map(officers.map(officer => [officer.code, officer]));
  const byCif = new Map<string, LoanOfficer | null>();
  for (const officer of officers) {
    const cif = normalizeCif(officer.code);
    byCif.set(cif, byCif.has(cif) ? null : officer);
  }
  const resolve = (value?: string | null) => {
    const code = value?.trim();
    const officer = code ? exact.get(code) ?? byCif.get(normalizeCif(code)) : null;
    return officer && staffGroup(officer.position) === 'transactions' ? officer : undefined;
  };

  return new Map(customers.map(customer => [customer.Id, resolve(customer.ManagerCif) ?? resolve(customer.OfficerCode)]));
}
