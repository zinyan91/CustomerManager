import { useEffect, useState } from 'react';
import { fetchDepositReportAccounts, type CustomerDepositAccountReport } from '../lib/api/depositReportAccountsApi';

export function useCustomerDepositAccountReport(customerId: number | null) {
  const [result, setResult] = useState<{
    id: number;
    report: CustomerDepositAccountReport | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (customerId === null) return;
    let canceled = false;
    void fetchDepositReportAccounts(customerId).then(report => {
      if (!canceled) setResult({ id: customerId, report, error: null });
    }).catch(error => {
      if (!canceled) setResult({ id: customerId, report: null, error: error instanceof Error ? error.message : String(error) });
    });
    return () => { canceled = true; };
  }, [customerId]);

  const current = result?.id === customerId ? result : null;
  return { report: current?.report ?? null, error: current?.error ?? null, loading: customerId !== null && !current };
}
