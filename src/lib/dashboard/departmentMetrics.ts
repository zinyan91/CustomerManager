import { aggregateByCustomer } from '../debtReport/transitions';
import { officerName, type OfficerNames } from '../disbursementReport/officers';
import { normalizeCif, uniqueOfficerByCif } from '../loanTracking/management';
import type { DebtReportRow } from '../../types/debtReport';
import type { DisbursementRow } from '../../types/disbursementReport';

type DebtAmounts = { group1: number; group2: number; group3: number; group4: number; group5: number; total: number };

export interface OfficerDebtRow extends DebtAmounts {
  code: string;
  name: string;
}

export interface DepartmentOfficerDebt {
  rows: OfficerDebtRow[];
  totals: DebtAmounts;
}

const emptyAmounts = (): DebtAmounts => ({ group1: 0, group2: 0, group3: 0, group4: 0, group5: 0, total: 0 });
const groupColumns = ['group1', 'group2', 'group3', 'group4', 'group5'] as const;

export function departmentOfficerDebt(
  debtRows: readonly DebtReportRow[],
  loans: readonly Pick<DisbursementRow, 'customerCode' | 'officerCode'>[],
  names: OfficerNames,
): DepartmentOfficerDebt {
  const customers = aggregateByCustomer(debtRows.map(row => ({ ...row, customerCode: normalizeCif(row.customerCode) })));
  const officers = uniqueOfficerByCif(loans);
  const byOfficer = new Map<string, OfficerDebtRow>();
  const totals = emptyAmounts();

  for (const [cif, customer] of customers) {
    if (customer.debt === 0) continue;
    const code = officers.get(cif) ?? '';
    const row = byOfficer.get(code) ?? { code, name: code ? officerName(code, names) : 'Chưa xác định', ...emptyAmounts() };
    const group = customer.group ?? 1;
    const bucket = groupColumns[group - 1] ?? 'group5';
    row[bucket] += customer.debt;
    row.total += customer.debt;
    totals[bucket] += customer.debt;
    totals.total += customer.debt;
    byOfficer.set(code, row);
  }

  const rows = [...byOfficer.values()].sort((a, b) => Number(!a.code) - Number(!b.code) || b.total - a.total || a.name.localeCompare(b.name, 'vi'));
  return { rows, totals };
}
