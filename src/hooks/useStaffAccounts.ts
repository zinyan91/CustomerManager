import { useCallback, useEffect, useState } from 'react';
import { listStaffAccounts, type StaffAccount } from '../lib/api/staffAccounts';

export function useStaffAccounts(enabled: boolean) {
  const [users, setUsers] = useState<StaffAccount[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      setUsers(await listStaffAccounts());
      setError(null);
    } catch (reason) {
      setUsers([]);
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => { void reload(); }, [reload]);
  return { users, loading, error, reload };
}
