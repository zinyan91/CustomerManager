import { useEffect, useState } from 'react';
import { fetchCustomersAPI } from '../lib/api';
import type { Customer } from '../types';

export function useDocumentCustomer(cif?: string) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerError, setCustomerError] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    fetchCustomersAPI().then(rows => {
      if (current) setCustomers(rows);
    }).catch(error => {
      if (current) setCustomerError(error.message ?? String(error));
    });
    return () => { current = false; };
  }, []);

  const contractCustomerId = selectedCustomerId ?? (cif ? customers.find(c => c.CifKh === cif)?.Id : undefined);
  return { customers, customerError, selectedCustomerId, setSelectedCustomerId, contractCustomerId };
}
