import { debtGroupShares } from '../debtReport/groupShares';
import { aggregateByCustomer } from '../debtReport/transitions';
import type { DebtReport, DebtReportRow } from '../../types/debtReport';

export function departmentMetrics(rows: DebtReportRow[]) {
  const shares = debtGroupShares(rows);
  const customers = [...aggregateByCustomer(rows).values()].filter(customer => customer.debt > 0).length;
  const riskDebt = shares.groups.filter(group => group.group >= 2).reduce((total, group) => total + group.debt, 0);
  return { debt: shares.debt, customers, riskShare: shares.debt > 0 ? riskDebt / shares.debt * 100 : null };
}

export function departmentTrend(reports: Pick<DebtReport, 'period' | 'rows'>[]) {
  return reports.map(report => ({ period: report.period, ...departmentMetrics(report.rows) }));
}
