import type { DepartmentDebtImport } from '../../types/businessResult';
import type { OfficerNames } from '../disbursementReport/officers';
import { displayLoanTrackingCode, normalizeCif, uniqueOfficerByCif } from '../loanTracking/management';
import type { DisbursementReport } from '../../types/disbursementReport';
import { summarizeOfficerDebt } from './departmentMetrics';
import { DEBT_GROUPS } from '../debtReport/groupShares';
import type { DebtGroupStat } from './portfolioStructure';

const officerCif = (code: string) => displayLoanTrackingCode(code.trim(), 'cif');

export function officerFallback(day: string, periods: readonly DisbursementReport[],
  managers: readonly { customerCode: string; officerCode: string }[]) {
  const loans = periods.filter(report => report.period <= day).at(-1)?.rows ?? [];
  const reported = new Set(loans.filter(row => row.officerCode.trim()).map(row => normalizeCif(row.customerCode)));
  const sources = [...loans, ...managers.filter(row => !reported.has(normalizeCif(row.customerCode)))];
  return uniqueOfficerByCif(sources.map(({ customerCode, officerCode }) => ({ customerCode, officerCode: officerCif(officerCode) })));
}

export function importedOfficerDebt(
  rows: DepartmentDebtImport['rows'], fallback: ReadonlyMap<string, string>, names: OfficerNames,
) {
  const customers = new Map<string, { debt: number; group: number }>();
  const officers = new Map<string, string>();
  for (const [index, row] of rows.entries()) {
    const cif = normalizeCif(row.customerCode) || `#${index}`;
    const prior = customers.get(cif);
    customers.set(cif, { debt: (prior?.debt ?? 0) + row.totalDebt, group: Math.max(prior?.group ?? 0, row.group) });
    if (!row.officerCode) continue;
    const code = officerCif(row.officerCode);
    officers.set(cif, officers.has(cif) && officers.get(cif) !== code ? '' : code);
  }
  for (const [cif, code] of fallback) {
    if (!officers.has(cif)) officers.set(cif, officerCif(code));
  }
  const groups = new Map<number, DebtGroupStat>(DEBT_GROUPS.map(group => [group, { group, count: 0, amount: 0 }]));
  for (const { group, debt } of customers.values()) {
    if (debt === 0) continue;
    const stat = groups.get(group) ?? { group, count: 0, amount: 0 };
    stat.count++;
    stat.amount += debt;
    groups.set(group, stat);
  }
  return { ...summarizeOfficerDebt(customers, officers, names), stats: [...groups.values()] };
}
