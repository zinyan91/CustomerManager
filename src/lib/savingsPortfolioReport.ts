import type { Customer } from '../types';
import type { OfficerNames } from './disbursementReport/officers';
import { displayManagerCif } from './customerStatus';
import { dateBucket, type DateBucket, displayLoanTrackingCode, normalizeCif } from './loanTracking/management';
import type { SavingsPortfolioRow } from './savingsPortfolio';
import { foldVi } from './textFold';

export interface SavingsReportRow extends SavingsPortfolioRow {
  cif: string;
  customerName: string;
  officerKey: string;
  officerCode: string;
  officerName: string;
}

export function savingsReportRows(rows: readonly SavingsPortfolioRow[], customers: readonly Customer[], names: OfficerNames) {
  const byId = new Map(customers.map(customer => [customer.Id, customer]));
  const byCif = new Map<string, Customer | null>();
  for (const customer of customers) {
    const key = normalizeCif(customer.CifKh ?? '');
    if (key) byCif.set(key, byCif.has(key) ? null : customer);
  }
  return rows.map((row): SavingsReportRow => {
    const customer = row.customerId === null ? byCif.get(row.reportCif ?? '') : byId.get(row.customerId);
    const cif = displayLoanTrackingCode(customer?.CifKh?.trim() || row.reportCif || '', 'cif');
    const managerCif = customer?.ManagerCif?.trim();
    const code = managerCif || customer?.OfficerCode?.trim() || '';
    const officerKey = normalizeCif(code);
    return {
      ...row, cif, customerName: customer?.FullName || row.reportName || '', officerKey,
      officerCode: managerCif ? displayManagerCif(managerCif) : code,
      officerName: code ? names[code] ?? names[officerKey] ?? 'Chưa rõ tên' : 'Chưa phân công',
    };
  });
}

export function filterSavingsReport(rows: readonly SavingsReportRow[], query: string, officer: string | null) {
  const key = foldVi(query.trim());
  return rows.filter(row => {
    if (officer !== null && row.officerKey !== officer) return false;
    if (!key) return true;
    return [row.customerName, row.cif, row.number, row.coreNumber, row.manualBook?.BookNumber].some(value =>
      value && (foldVi(value).includes(key) || normalizeCif(value).includes(key)));
  });
}

export const currentSavingsBalance = (row: SavingsPortfolioRow) =>
  row.manualBook?.IsClosed ? 0 : row.balanceVnd ?? 0;

export function savingsMaturityBuckets(rows: SavingsReportRow[], today?: string) {
  const result: Record<DateBucket, SavingsReportRow[]> = { thirty: [], fifteen: [], five: [], due: [] };
  if (today) for (const row of rows) {
    if (row.manualBook?.IsClosed) continue;
    const bucket = dateBucket(row.maturityDate, today);
    if (bucket) result[bucket].push(row);
  }
  return result;
}

export function summarizeSavingsByOfficer(rows: readonly SavingsReportRow[]) {
  const groups = new Map<string, { key: string; code: string; name: string; count: number; balance: number }>();
  for (const row of rows) {
    const group = groups.get(row.officerKey) ?? {
      key: row.officerKey, code: row.officerCode, name: row.officerName, count: 0, balance: 0,
    };
    group.count++;
    group.balance += currentSavingsBalance(row);
    groups.set(row.officerKey, group);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.code.localeCompare(b.code));
}
