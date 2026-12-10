import { useEffect, useState } from 'react';
import { fetchLoanTrackingPeriods, fetchLoanTrackingRows } from '../lib/api/loanTrackingApi';
import { fetchCustomerNamesByCifAPI } from '../lib/api/customerNameApi';
import { applyCustomerNames } from '../lib/customerNames';
import { departmentOperationalAlerts, departmentRateAlerts } from '../lib/dashboard/departmentAlerts';
import { loadAlertSnapshot } from '../lib/reports/alertLoader';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { todayIso } from '../lib/utils';

export function useDepartmentAlerts() {
  const today = todayIso();
  const [alerts, setAlerts] = useState<ReturnType<typeof departmentOperationalAlerts> | null>(null);
  const [rate, setRate] = useState<{ period: string; rows: ReturnType<typeof departmentRateAlerts> } | null>();
  const [alertError, setAlertError] = useState('');
  const [rateError, setRateError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setAlertError('');
    setRateError('');
    void loadAlertSnapshot(today, { kind: 'all' }).then(snapshot => {
      if (active) setAlerts(departmentOperationalAlerts(snapshot));
    }).catch(error => { if (active) setAlertError(reportErrorMessage(error)); });
    void fetchLoanTrackingPeriods().then(async ([latest]) => {
      if (!latest) return null;
      const [rows, customerNames] = await Promise.all([
        fetchLoanTrackingRows(latest.period),
        fetchCustomerNamesByCifAPI().catch(() => new Map<string, string>()),
      ]);
      return { period: latest.period, rows: departmentRateAlerts(applyCustomerNames(rows, customerNames), today) };
    }).then(result => { if (active) setRate(result); })
      .catch(error => { if (active) setRateError(reportErrorMessage(error)); });
    return () => { active = false; };
  }, [today, revision]);

  return { alerts, rate, alertError, rateError, reload: () => setRevision(v => v + 1) };
}

export type DepartmentAlertsState = ReturnType<typeof useDepartmentAlerts>;
