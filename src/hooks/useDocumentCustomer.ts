import { useState } from 'react';
import { useCustomerOptions } from './useCustomerOptions';

export function useDocumentCustomer(cif?: string) {
  const { customers, customerLoad } = useCustomerOptions();
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);

  const contractCustomerId = selectedCustomerId ?? (cif ? customers.find(c => c.CifKh === cif)?.Id : undefined);
  return { customers, customerLoad, selectedCustomerId, setSelectedCustomerId, contractCustomerId };
}
