import React, { useState, useEffect, useCallback, useMemo, useLayoutEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { SCOPE_ALL, buildManagedUsers, resolveScopeId, scopeFromId, type ManagedUserItem } from '../lib/ownerScope';
import { setActiveOwnerScope } from '../lib/ownerScopeStore';
import { UserScopeContext, type UserScopeContextType } from './UserScopeContext';

export const UserScopeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, role, can, roleLoading, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const canSwitch = can('scope.switch');

  const [managedUsers, setManagedUsers] = useState<ManagedUserItem[]>([]);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [override, setOverride] = useState<{ userId: string; id: string } | null>(null);

  const refreshUsers = useCallback(async () => {
    if (!canSwitch) return;
    setLoading(true);
    setError(null);
    try {
      const [rolesRes, countsRes] = await Promise.all([
        supabase.from('UserRoles').select('UserId, FullName, Role').order('FullName'),
        supabase.rpc('get_user_customer_counts'),
      ]);
      if (rolesRes.error) throw new Error(`Không nạp được danh sách tài khoản: ${rolesRes.error.message}`);
      if (countsRes.error) throw new Error(`Không đếm được khách hàng theo tài khoản: ${countsRes.error.message}`);
      setManagedUsers(buildManagedUsers(rolesRes.data ?? [], countsRes.data ?? [], userId));
    } catch (err) {
      setManagedUsers([]);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
      setUsersLoaded(true);
    }
  }, [canSwitch, userId]);

  useEffect(() => {
    if (canSwitch) {
      setUsersLoaded(false);
      void refreshUsers();
    } else {
      setManagedUsers([]);
      setUsersLoaded(false);
    }
  }, [canSwitch, refreshUsers]);

  const requestedId = override?.userId === userId ? override.id : null;

  const effectiveId = useMemo(
    () =>
      role === 'user_admin' ? SCOPE_ALL : resolveScopeId({
        canSwitch,
        ownUserId: userId,
        requestedId,
        knownUserIds: managedUsers.map((u) => u.userId),
      }),
    [role, canSwitch, userId, requestedId, managedUsers]
  );

  const ready = !authLoading && !roleLoading && (!canSwitch || usersLoaded);
  const ownerScope = useMemo(() => scopeFromId(effectiveId), [effectiveId]);

  // Layout effect chạy trước mọi useEffect nạp dữ liệu của các màn con.
  useLayoutEffect(() => {
    setActiveOwnerScope(ready ? ownerScope : { kind: 'all' });
    return () => setActiveOwnerScope({ kind: 'all' });
  }, [ready, ownerScope]);

  const setSelectedUserId = useCallback(
    (id: string) => {
      if (!canSwitch || !userId) return;
      setOverride({ userId, id });
    },
    [canSwitch, userId]
  );

  const selectedUser = useMemo(
    () => managedUsers.find((u) => u.userId === effectiveId) ?? null,
    [managedUsers, effectiveId]
  );

  const value = useMemo<UserScopeContextType>(
    () => ({
      managedUsers,
      selectedUserId: effectiveId,
      setSelectedUserId,
      selectedUser,
      ownerScope,
      scopeKey: `${userId ?? ''}:${effectiveId}`,
      ready,
      loading,
      error,
      refreshUsers,
    }),
    [managedUsers, effectiveId, setSelectedUserId, selectedUser, ownerScope, userId, ready, loading, error, refreshUsers]
  );

  return <UserScopeContext.Provider value={value}>{children}</UserScopeContext.Provider>;
};
