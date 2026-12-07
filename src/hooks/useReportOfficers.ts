import { useEffect, useState } from 'react';
import { fetchCustomersStrictAPI } from '../lib/api/customerApi';
import { fetchDisbursementReportsAPI } from '../lib/api/disbursementReportApi';
import { fetchLoanOfficersAPI } from '../lib/api/loanOfficerApi';
import type { OfficerNames } from '../lib/disbursementReport/officers';
import { normalizeCif, uniqueOfficerByCif } from '../lib/loanTracking/management';
import { reportErrorMessage } from '../lib/reports/errorMessage';

export function useReportOfficers() {
  const [officers, setOfficers] = useState<{ codes: Map<string, string>; names: OfficerNames }>({
    codes: new Map(), names: {},
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchCustomersStrictAPI(undefined, { kind: 'all' }),
      fetchDisbursementReportsAPI(),
      fetchLoanOfficersAPI(),
    ]).then(([customers, reports, names]) => {
      const latest = reports.at(-1)?.rows ?? [];
      const codes = uniqueOfficerByCif(latest);
      const reported = new Set(latest.filter(row => row.officerCode.trim()).map(row => normalizeCif(row.customerCode)));
      for (const customer of customers) {
        const cif = normalizeCif(customer.CifKh);
        if (customer.ManagerCif) codes.set(cif, customer.ManagerCif);
        else if (customer.OfficerCode && !reported.has(cif)) codes.set(cif, customer.OfficerCode);
      }
      if (active) setOfficers({ codes, names });
    }).catch(error => { if (active) setError(reportErrorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return { ...officers, error, loading };
}
