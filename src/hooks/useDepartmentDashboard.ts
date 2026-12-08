import { useEffect, useMemo, useState } from 'react';
import { fetchDepartmentDebtReports } from '../lib/api/departmentReportsApi';
import { departmentOfficerDebt } from '../lib/dashboard/departmentMetrics';
import { debtGroupShares } from '../lib/debtReport/groupShares';
import type { DebtReport } from '../types/debtReport';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import type { LeaderReports } from './useLeaderReports';

export function useDepartmentDashboard(leaderReports: LeaderReports | null) {
  const [current, setCurrent] = useState<Pick<DebtReport, 'period' | 'rows'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void fetchDepartmentDebtReports().then(reports => {
      if (active) setCurrent(reports.at(-1) ?? null);
    }).catch(error => {
      if (active) setError(reportErrorMessage(error));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  const debt = useMemo(() => current ? { period: current.period, shares: debtGroupShares(current.rows) } : null, [current]);
  const officerDebt = useMemo(() => {
    if (!current || !leaderReports || leaderReports.disbursement.error) return null;
    const ownership = leaderReports.disbursementPeriods?.find(report => report.period === current.period);
    return departmentOfficerDebt(current.rows, ownership?.rows ?? [], leaderReports.officers);
  }, [current, leaderReports]);
  return {
    loading, error, debt, officerDebt, reload: () => setRevision(value => value + 1),
  };
}
