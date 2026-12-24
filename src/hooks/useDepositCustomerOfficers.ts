import { useEffect, useMemo, useState } from 'react';
import type { Customer } from '../types';
import { fetchDepositAssignmentCodes } from '../lib/api/depositManagementApi';
import { listLoanOfficersAPI } from '../lib/api/loanOfficerApi';
import { depositManagersByCustomer, transactionOfficers } from '../lib/customerDepositOfficers';
import type { LoanOfficer } from '../lib/disbursementReport/officers';
import { reportErrorMessage } from '../lib/reports/errorMessage';

export function useDepositCustomerOfficers(customers: Customer[], enabled: boolean) {
  const [officers, setOfficers] = useState<LoanOfficer[] | null>(null);
  const [assignments, setAssignments] = useState(new Map<number, string>());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setError('');
    setOfficers(null);
    void Promise.all([listLoanOfficersAPI(), fetchDepositAssignmentCodes()]).then(([rows, codes]) => {
      if (!active) return;
      setAssignments(codes);
      setOfficers(rows);
    }).catch(err => {
      if (active) setError(reportErrorMessage(err));
    });
    return () => { active = false; };
  }, [enabled]);

  return useMemo(() => {
    const options = transactionOfficers(officers ?? []);
    const byCustomer = depositManagersByCustomer(customers, officers ?? []);
    const byCode = new Map(options.map(officer => [officer.code, officer]));
    for (const [id, code] of assignments) byCustomer.set(id, byCode.get(code));
    return {
      loading: enabled && !officers && !error,
      error: enabled ? error : '',
      options, byCustomer, assignments,
      transferred: (id: number, code: string) => setAssignments(previous => new Map(previous).set(id, code)),
    };
  }, [customers, officers, enabled, error, assignments]);
}
