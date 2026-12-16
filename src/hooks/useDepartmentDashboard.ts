import { useEffect, useMemo, useState } from 'react';
import { fetchCustomerManagers, fetchDepartmentDebtReports, fetchLatestDepartmentImport } from '../lib/api/departmentReportsApi';
import { importedOfficerDebt, officerFallback } from '../lib/dashboard/importedOfficerDebt';
import { onReportSaved } from '../lib/reports/reportRefresh';
import type { DepartmentDebtImport } from '../types/businessResult';
import { departmentOfficerDebt } from '../lib/dashboard/departmentMetrics';
import { importedLoanMethods } from '../lib/dashboard/portfolioStructure';
import { debtGroupShares } from '../lib/debtReport/groupShares';
import type { DebtReport } from '../types/debtReport';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import type { LeaderReports } from './useLeaderReports';

export function useDepartmentDashboard(leaderReports: LeaderReports | null) {
  const [current, setCurrent] = useState<Pick<DebtReport, 'period' | 'rows'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState<DepartmentDebtImport | null>(null);
  const [managers, setManagers] = useState<Awaited<ReturnType<typeof fetchCustomerManagers>>>([]);
  useEffect(() => onReportSaved(change => {
    if (change.kind === 'kqkd') setRevision(value => value + 1);
  }), []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void Promise.all([fetchDepartmentDebtReports(), fetchLatestDepartmentImport()]).then(async ([reports, imported]) => {
      const latest = reports.at(-1) ?? null;
      const selected = imported && (!latest || imported.day >= latest.period) ? imported : null;
      const fallback = selected?.rows.some(row => !row.officerCode) ? await fetchCustomerManagers() : [];
      if (!active) return;
      setCurrent(latest);
      setSnapshot(selected);
      setManagers(fallback);
    }).catch(error => {
      if (active) {
        setSnapshot(null);
        setCurrent(null);
        setError(reportErrorMessage(error));
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  const { debt, officerDebt } = useMemo(() => {
    if (snapshot) {
      const fallback = officerFallback(snapshot.day, leaderReports?.disbursementPeriods ?? [], managers);
      const { stats, ...officerDebt } = importedOfficerDebt(snapshot.rows, fallback, leaderReports?.officers ?? {});
      return { debt: { period: snapshot.day, stats, methods: importedLoanMethods(snapshot.rows) }, officerDebt };
    }
    if (!current) return { debt: null, officerDebt: null };
    const debt = { period: current.period, shares: debtGroupShares(current.rows) };
    if (!leaderReports || leaderReports.disbursement.error) return { debt, officerDebt: null };
    const ownership = leaderReports.disbursementPeriods?.find(report => report.period === current.period);
    return { debt, officerDebt: departmentOfficerDebt(current.rows, ownership?.rows ?? [], leaderReports.officers) };
  }, [current, leaderReports, snapshot, managers]);
  return {
    loading, error, debt, officerDebt, officerPeriod: debt?.period,
    reload: () => setRevision(value => value + 1),
  };
}
