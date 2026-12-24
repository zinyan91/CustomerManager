import { belongsToCredit } from '../lib/creditCustomers';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Customer } from '../types';
import { fetchCustomersAPI } from '../lib/api';
import { fetchCustomerClassificationAPI } from '../lib/api/customerClassificationApi';
import { filterActiveCustomers } from '../lib/customerStatus';
import { useOutletContext } from 'react-router';

export function useCustomerProductDirectory(product: 'loan' | 'deposit', enabled = true) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [classified, setClassified] = useState(new Set<number>());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let canceled = false;
    setLoading(true);
    setError(null);
    async function load() {
      try {
        const active = filterActiveCustomers(await fetchCustomersAPI());
        if (canceled) return;
        const classifications = await fetchCustomerClassificationAPI(active.map(c => c.Id));
        if (canceled) return;
        setCustomers(product === 'loan' ? active.filter(c => belongsToCredit(classifications.get(c.Id))) : active);
        setClassified(new Set([...classifications].flatMap(([id, c]) =>
          (product === 'loan' ? c.HasLoan : c.HasDeposit) ? [id] : [])));
      } catch (err) {
        if (!canceled) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (!canceled) setLoading(false);
      }
    }
    void load();
    return () => { canceled = true; };
  }, [product, enabled, revision]);

  const options = useMemo(() => customers.filter(c => classified.has(c.Id)), [customers, classified]);
  return { customers, options, loading, error, reload };
}

export type CustomerProductDirectory = ReturnType<typeof useCustomerProductDirectory>;

export interface LoanWorkspaceOutlet {
  borrowers: CustomerProductDirectory;
  rememberKunn: (customerId: number, kunnId: number | null) => void;
}

export function useLoanWorkspaceOutlet() {
  return useOutletContext<LoanWorkspaceOutlet | null>();
}

export function useLoanWorkspaceDirectory() {
  return useLoanWorkspaceOutlet()?.borrowers;
}

export function useBorrowerDirectory() {
  const shared = useLoanWorkspaceDirectory();
  const local = useCustomerProductDirectory('loan', !shared);
  return shared ?? local;
}
