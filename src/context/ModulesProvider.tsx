import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { resolveModules } from '../lib/modules';
import { fetchOwnAccess, type UserAccess } from '../lib/api/userModulesApi';
import { ModulesContext, type ModulesContextType } from './ModulesContext';

export const ModulesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin, role, roleLoading } = useAuth();
  const unrestricted = isAdmin || role === 'user_admin';
  const userId = user?.id ?? null;
  const [loaded, setLoaded] = useState<{ userId: string; stored: UserAccess | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const stored = await fetchOwnAccess(userId);
      setLoaded({ userId, stored });
      setError(null);
    } catch (err) {
      console.error('Không tra được cờ module:', err);
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [userId]);

  useEffect(() => {
    setLoaded(null);
    setError(null);
    if (userId && !roleLoading && !unrestricted) void load();
  }, [userId, roleLoading, unrestricted, load]);

  // Quản trị đổi cờ có hiệu lực ngay ở CSDL; mở lại tab thì cập nhật luôn menu
  useEffect(() => {
    if (!userId || roleLoading || unrestricted) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [userId, roleLoading, unrestricted, load]);

  const value = useMemo<ModulesContextType>(() => {
    const resolved = userId !== null && !roleLoading && (unrestricted || loaded?.userId === userId);
    return {
      ready: resolved,
      allowed: resolved ? resolveModules(unrestricted ? null : loaded?.stored?.modules, unrestricted) : [],
      disabledFeatures: resolved && !unrestricted ? loaded?.stored?.disabledFeatures ?? [] : [],
      error,
      reload: () => void load(),
    };
  }, [userId, roleLoading, unrestricted, loaded, error, load]);

  return <ModulesContext.Provider value={value}>{children}</ModulesContext.Provider>;
};
