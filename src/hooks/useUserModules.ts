import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAllUserAccess, saveUserModules, type UserAccess } from '../lib/api/userModulesApi';
import type { ModuleId } from '../lib/modules';

export function useUserModules(enabled: boolean, actorId: string | null) {
  const [access, setAccess] = useState<Record<string, UserAccess>>({});
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setAccess(await fetchAllUserAccess());
      setError(null);
    } catch (err) {
      setAccess({});
      setError(err instanceof Error ? err.message : 'Không đọc được cờ module.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  const save = useCallback(async (userId: string, modules: readonly ModuleId[], disabledFeatures?: readonly string[]) => {
    if (!actorId) throw new Error('Chưa đăng nhập.');
    await saveUserModules(userId, modules, actorId, disabledFeatures);
    await reload();
  }, [actorId, reload]);

  const byUser = useMemo(() => Object.fromEntries(Object.entries(access).map(([id, entry]) => [id, entry.modules])), [access]);
  return { byUser, access, loading, error, reload, save };
}
