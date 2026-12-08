import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Customer } from '../types';
import { fetchAssignedDepositCustomers } from '../lib/api/depositManagementApi';

export function useAssignedDepositCustomers(customers: Customer[], enabled = true) {
  const [assigned, setAssigned] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true);
    setError('');
    void fetchAssignedDepositCustomers().then(rows => {
      if (active) setAssigned(rows);
    }).catch((err: unknown) => {
      if (!active) return;
      setAssigned([]);
      setError(err instanceof Error ? err.message : String(err));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [enabled, revision]);

  const directory = useMemo(() => {
    const assignedIds = enabled ? assigned.map(customer => customer.Id) : [];
    const assignedById = new Map(enabled ? assigned.map(customer => [customer.Id, customer]) : []);
    const merged = customers.map(customer => {
      const assignment = assignedById.get(customer.Id);
      assignedById.delete(customer.Id);
      return assignment ? { ...customer, ManagerCif: assignment.ManagerCif } : customer;
    });
    return {
      customers: [...merged, ...assignedById.values()],
      assignedIds,
      assignedOnly: assignedById,
    };
  }, [assigned, customers, enabled]);

  return { ...directory, loading: enabled && loading, error: enabled ? error : '', reload };
}
