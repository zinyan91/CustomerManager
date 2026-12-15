import { useEffect, useState } from 'react';
import { fetchCreditContractsByCustomerAPI } from '../lib/api';

export function useDocumentContracts(customerId?: number | null) {
  const [result, setResult] = useState<{ id: number; numbers: string[]; error?: string }>();
  useEffect(() => {
    if (customerId == null) return;
    let current = true;
    fetchCreditContractsByCustomerAPI(customerId).then(rows => {
      if (current) setResult({ id: customerId, numbers: rows.map(row => row.HdtdNumber) });
    }).catch(error => {
      if (current) setResult({ id: customerId, numbers: [], error: error.message ?? String(error) });
    });
    return () => { current = false; };
  }, [customerId]);
  return result?.id === customerId ? result : undefined;
}
