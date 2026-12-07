import { useEffect, useMemo, useState } from 'react';
import { fetchDepartmentDebtReports } from '../lib/api/departmentReportsApi';
import { departmentTrend } from '../lib/dashboard/departmentMetrics';
import { debtGroupShares } from '../lib/debtReport/groupShares';
import type { DebtReport } from '../types/debtReport';
import { reportErrorMessage } from '../lib/reports/errorMessage';

export function useDepartmentDashboard() {
  const [reports, setReports] = useState<Pick<DebtReport, 'period' | 'rows'>[]>([]);
  const trend = useMemo(() => departmentTrend(reports), [reports]);
  const [selected, selectPeriod] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void fetchDepartmentDebtReports().then(reports => {
      if (active) setReports(reports);
    }).catch(error => {
      if (active) setError(reportErrorMessage(error));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  const index = trend.findIndex(row => row.period === selected);
  const currentIndex = index < 0 ? trend.length - 1 : index;
  const displayedTrend = useMemo(() => trend.slice(Math.max(0, currentIndex - 11), currentIndex + 1), [trend, currentIndex]);
  return {
    loading, error, trend, displayedTrend, current: trend[currentIndex], previous: trend[currentIndex - 1],
    debt: reports[currentIndex] ? { period: reports[currentIndex].period, shares: debtGroupShares(reports[currentIndex].rows) } : null,
    selectPeriod, reload: () => setRevision(value => value + 1),
  };
}
