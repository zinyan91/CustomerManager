import { useEffect, useState } from 'react';
import { fetchCustomersStrictAPI } from '../lib/api';
import type { Customer } from '../types';

export function useCustomerOptions() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchCustomersStrictAPI({ includeArchived: false })
      .then(rows => { if (active) setCustomers(rows); })
      .catch(reason => { if (active) setError(reason?.message || String(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return { customers, customerLoad: { error, loading, retry: () => setAttempt(i => i + 1) } };
}
