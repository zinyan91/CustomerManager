import { useEffect, useState } from 'react';
import type { Customer } from '../types';
import { fetchCustomersStrictAPI } from '../lib/api/customerApi';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { useAssignedDepositCustomers } from './useAssignedDepositCustomers';
import { useSavingsPortfolio } from './useSavingsPortfolio';

export function useDepositReport() {
  const [customers, setCustomers] = useState<Customer[]>();
  const [error, setError] = useState('');
  const directory = useAssignedDepositCustomers(customers ?? []);
  const portfolio = useSavingsPortfolio(directory.assignedIds);
  useEffect(() => {
    let active = true;
    void fetchCustomersStrictAPI(undefined).then(rows => {
      if (active) setCustomers(rows);
    }).catch(cause => {
      if (active) setError(reportErrorMessage(cause));
    });
    return () => { active = false; };
  }, []);
  return {
    customers: directory.customers, rows: portfolio.rows, period: portfolio.period,
    error: error || directory.error || portfolio.error,
    loading: !customers || directory.loading || portfolio.loading,
  };
}
