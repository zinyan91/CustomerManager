import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SavingsBook } from '../types';
import { fetchAllSavingsBooksAPI } from '../lib/api';
import { fetchDepositReportAccounts, type DepositReportAccount } from '../lib/api/depositReportAccountsApi';
import { onReportSaved } from '../lib/reports/reportRefresh';
import { combineSavingsPortfolio } from '../lib/savingsPortfolio';

export function useSavingsPortfolio(assignedIds: number[]) {
  const [books, setBooks] = useState<SavingsBook[]>([]);
  const [accounts, setAccounts] = useState<DepositReportAccount[]>([]);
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
    void Promise.all([fetchAllSavingsBooksAPI(undefined, assignedIds), fetchDepositReportAccounts(undefined, assignedIds)]).then(([saved, report]) => {
      if (canceled) return;
      setBooks(saved);
      setAccounts(report?.accounts ?? []);
      setPeriod(report?.period ?? null);
    }).catch(err => {
      if (!canceled) setError(err instanceof Error ? err.message : String(err));
    }).finally(() => {
      if (!canceled) setLoading(false);
    });
    return () => { canceled = true; };
  }, [revision, assignedIds]);

  const rows = useMemo(() => combineSavingsPortfolio(books, accounts), [accounts, books]);
  return { rows, period, error, loading, reload };
}
