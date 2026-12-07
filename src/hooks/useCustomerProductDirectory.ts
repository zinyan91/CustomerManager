import { useEffect, useMemo, useState } from 'react';
import type { Customer } from '../types';
import { fetchCustomersAPI } from '../lib/api';
import { fetchCustomerClassificationAPI } from '../lib/api/customerClassificationApi';
import { filterActiveCustomers } from '../lib/customerStatus';

export function useCustomerProductDirectory(product: 'loan' | 'deposit') {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [classified, setClassified] = useState(new Set<number>());
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let canceled = false;
    async function load() {
      try {
        const active = filterActiveCustomers(await fetchCustomersAPI());
        if (canceled) return;
        setCustomers(active);
        const classifications = await fetchCustomerClassificationAPI(active.map(c => c.Id));
        if (canceled) return;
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
  }, [product]);

  const options = useMemo(() => showAll ? customers : customers.filter(c => classified.has(c.Id)), [showAll, customers, classified]);
  return { customers, options, showAll, setShowAll, loading, error };
}

export type CustomerProductDirectory = ReturnType<typeof useCustomerProductDirectory>;
