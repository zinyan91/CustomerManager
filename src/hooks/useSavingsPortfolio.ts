import { classifyDeposits, type DepositSnapshot } from '../lib/depositMovement';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SavingsBook } from '../types';
import { fetchAllSavingsBooksAPI } from '../lib/api';
import { fetchDepositReportAccounts, type DepositReportAccount } from '../lib/api/depositReportAccountsApi';
import { onReportSaved } from '../lib/reports/reportRefresh';
import { combineSavingsPortfolio } from '../lib/savingsPortfolio';

export function useSavingsPortfolio(assignedIds: number[], compare = false) {
  const [books, setBooks] = useState<SavingsBook[]>([]);
  const [accounts, setAccounts] = useState<DepositReportAccount[]>([]);
  const [previous, setPrevious] = useState<DepositSnapshot | null>(null);
  const [comparisonError, setComparisonError] = useState('');
  const [period, setPeriod] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => onReportSaved(change => {
    if (change.kind === 'kqkd') reload();
  }), [reload]);

  useEffect(() => {
    let canceled = false;
    setLoading(true);
    setError(null);
    void Promise.all([fetchAllSavingsBooksAPI(undefined, assignedIds), fetchDepositReportAccounts(undefined, assignedIds)]).then(async ([saved, report]) => {
      if (canceled) return;
      let prior = null;
      let failure = '';
      if (compare && report) {
        try {
          prior = await fetchDepositReportAccounts(undefined, assignedIds, report.period);
        } catch (err) {
          failure = err instanceof Error ? err.message : String(err);
        }
      }
      if (canceled) return;
      setPrevious(prior);
      setComparisonError(failure);
      setBooks(saved);
      setAccounts(report?.accounts ?? []);
      setPeriod(report?.period ?? null);
    }).catch(err => {
      if (!canceled) setError(err instanceof Error ? err.message : String(err));
    }).finally(() => {
      if (!canceled) setLoading(false);
    });
    return () => { canceled = true; };
  }, [revision, assignedIds, compare]);

  const rows = useMemo(() => {
    const portfolio = combineSavingsPortfolio(books, accounts);
    return period && previous ? classifyDeposits(portfolio, { period, accounts }, previous) : portfolio;
  }, [accounts, books, period, previous]);
  return { rows, period, previousPeriod: previous?.period, comparisonError, error, loading, reload };
}
