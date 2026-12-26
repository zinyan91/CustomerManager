import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchLoanTrackingPeriods, fetchLoanTrackingRowsWithKunn } from '../lib/api/loanTrackingApi';
import { fetchCustomerNamesByCifAPI } from '../lib/api/customerNameApi';
import { applyCustomerNames } from '../lib/customerNames';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { onReportSaved } from '../lib/reports/reportRefresh';
import type { LoanTrackingPeriod, LoanTrackingRow } from '../types/loanTracking';

export function resolveLoanTrackingPeriod(
  periods: readonly LoanTrackingPeriod[],
  requested?: string,
  current = '',
): string {
  if (requested && periods.some(item => item.period === requested)) return requested;
  if (current && periods.some(item => item.period === current)) return current;
  return periods[0]?.period ?? '';
}

export function useLoanTrackingReport() {
  const [periods, setPeriods] = useState<LoanTrackingPeriod[]>([]);
  const [selectedPeriod, selectPeriod] = useState('');
  const [loaded, setLoaded] = useState<{ period: string; rows: LoanTrackingRow[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [rowError, setRowError] = useState('');
  const [customerNames, setCustomerNames] = useState<Map<string, string>>(() => new Map());
  const [refresh, setRefresh] = useState<{ period?: string }>({});
  const reload = useCallback(() => setRefresh({}), []);

  useEffect(() => onReportSaved(change => {
    if (change.kind === 'loan-tracking') setRefresh({ period: change.period });
  }), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    void Promise.all([
      fetchLoanTrackingPeriods(),
      fetchCustomerNamesByCifAPI().catch(() => new Map<string, string>()),
    ]).then(([result, names]) => {
      if (!active) return;
      setCustomerNames(names);
      setPeriods(result);
      selectPeriod(current => resolveLoanTrackingPeriod(result, refresh.period, current));
    }).catch(error => {
      if (active) setLoadError(reportErrorMessage(error));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setLoaded(null);
    setRowError('');
    if (selectedPeriod) {
      void fetchLoanTrackingRowsWithKunn(selectedPeriod).then(result => {
        if (active) setLoaded({ period: selectedPeriod, rows: result });
      }).catch(error => {
        if (active) setRowError(reportErrorMessage(error));
      });
    }
    return () => { active = false; };
  }, [selectedPeriod, refresh]);

  const rows = useMemo(
    () => (loaded?.period === selectedPeriod ? applyCustomerNames(loaded.rows, customerNames) : []),
    [loaded, selectedPeriod, customerNames],
  );

  return {
    periods, selectedPeriod, rows, loading, loadError, rowError, reload,
  };
}
