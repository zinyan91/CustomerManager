import { useEffect, useMemo, useState } from 'react';
import type { Customer } from '../types';
import { listLoanOfficersAPI } from '../lib/api/loanOfficerApi';
import { depositManagersByCustomer, transactionOfficers } from '../lib/customerDepositOfficers';
import type { LoanOfficer } from '../lib/disbursementReport/officers';
import { reportErrorMessage } from '../lib/reports/errorMessage';

export function useDepositCustomerOfficers(customers: Customer[], enabled: boolean) {
  const [officers, setOfficers] = useState<LoanOfficer[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setError('');
    void listLoanOfficersAPI().then(rows => {
      if (active) setOfficers(rows);
    }).catch(err => {
      if (active) setError(reportErrorMessage(err));
    });
    return () => { active = false; };
  }, [enabled]);

  return useMemo(() => ({
    loading: enabled && !officers && !error,
    error: enabled ? error : '',
    options: transactionOfficers(officers ?? []),
    byCustomer: depositManagersByCustomer(customers, officers ?? []),
  }), [customers, officers, enabled, error]);
}
