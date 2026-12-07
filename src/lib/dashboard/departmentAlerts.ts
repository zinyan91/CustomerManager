import type { LoanTrackingRow } from '../../types/loanTracking';
import { normalizeCif } from '../loanTracking/management';
import { selectAlertRows, type AlertSnapshot } from '../reports/alertData';
import { daysUntil } from '../utils';

export interface DepartmentAlertRow {
  key: string;
  reference: string;
  customerName: string;
  customerCode: string;
  date: string;
  daysLeft: number;
}

export function departmentOperationalAlerts(snapshot: AlertSnapshot) {
  const alerts = selectAlertRows(snapshot, { onlyGroup1: false, due: 'all', search: '' });
  return {
    credit: alerts.credit.map(({ key, masterNo, customer, endDateStr, daysLeft }): DepartmentAlertRow => ({
      key, reference: masterNo, customerName: customer?.FullName ?? '', customerCode: customer?.CifKh ?? '',
      date: endDateStr, daysLeft: daysLeft!,
    })),
    kunn: alerts.kunn.map(({ contract, customer, daysLeft }): DepartmentAlertRow => ({
      key: String(contract.Id), reference: contract.ContractNumber ?? '', customerName: customer?.FullName ?? '',
      customerCode: customer?.CifKh ?? '', date: contract.KunnDueDate ?? '', daysLeft: daysLeft!,
    })),
    collateral: alerts.collateral.map(({ collateral, customer, expiryDateStr, daysLeft }): DepartmentAlertRow => ({
      key: String(collateral.Id), reference: collateral.AssetCode || collateral.Address || '',
      customerName: customer?.FullName ?? '', customerCode: customer?.CifKh ?? '', date: expiryDateStr!, daysLeft: daysLeft!,
    })),
  };
}

export function departmentRateAlerts(rows: readonly LoanTrackingRow[], today: string): DepartmentAlertRow[] {
  return rows.flatMap(row => {
    const daysLeft = daysUntil(row.nextRateDate, today);
    if (daysLeft === null || daysLeft > 30 || (row.convertedBalance ?? row.balance ?? 0) <= 0) return [];
    return [{
      key: JSON.stringify([row.unitCode, row.account]), reference: row.account, customerName: row.customerName,
      customerCode: normalizeCif(row.customerCode), date: row.nextRateDate!, daysLeft,
    }];
  }).sort((a, b) => a.daysLeft - b.daysLeft);
}
