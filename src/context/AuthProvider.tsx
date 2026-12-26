import React, { useEffect, useState, useMemo, useCallback } from 'react';
import type { Session } from '@supabase/supabase-js';
import { observeSession, supabase } from '../lib/supabase';
import { sessionChanged } from '../lib/sharedSession';
import { crmOrigin, sessionKey } from '../lib/sessionOrigins';
import { can as canRole, isAppRole, type AppRole, type Capability } from '../lib/permissions';
import { clearCachedEntries } from '../lib/drive/driveEntriesCache';
import { clearDriveAccess, syncDriveAccessUser } from '../lib/drive/driveToken';
import { clearAllLocalPiiCaches, setActiveCacheUserId, syncLocalCacheUser } from '../lib/localCacheScope';
import { signInWithUsername } from '../lib/api/usernameLogin';
import { AuthContext, type AuthContextType } from './AuthContext';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [fullName, setFullName] = useState<string | null>(null);
  const [roleResolvedFor, setRoleResolvedFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let revision = 0;
    const sync = () => {
      const current = ++revision;
      void supabase.auth.getSession().then(({ data, error }) => {
        if (current !== revision) return;
        if (error) {
          console.error(error);
          setLoading(false);
          return;
        }
        observeSession(data.session);
        syncDriveAccessUser(data.session?.user?.id ?? null);
        syncLocalCacheUser(data.session?.user?.id ?? null);
        setSession(data.session);
        setLoading(false);
      }).catch(error => {
        console.error(error);
        if (current === revision) setLoading(false);
      });
    };
    const onStorage = (event: StorageEvent) => {
      if (location.origin === crmOrigin && (event.key === sessionKey || event.key === null)) sync();
    };
    const resume = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    window.addEventListener('pageshow', resume);
    sessionChanged.addEventListener('change', sync);
    window.addEventListener('storage', onStorage);
    sync();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      revision++;
      observeSession(newSession);
      syncDriveAccessUser(newSession?.user?.id ?? null);
      syncLocalCacheUser(newSession?.user?.id ?? null);
      setSession(newSession);
      setLoading(false);
    });

    return () => {
      revision++;
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', resume);
      window.removeEventListener('pageshow', resume);
      sessionChanged.removeEventListener('change', sync);
      window.removeEventListener('storage', onStorage);
      sub.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id ?? null;

  useEffect(() => {
    if (!userId) return;
    syncDriveAccessUser(userId);
    syncLocalCacheUser(userId);
    return () => {
      clearCachedEntries();
      clearDriveAccess();
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setRole(null);
      setFullName(null);
      setRoleResolvedFor(null);
      return;
    }

    let cancelled = false;
    supabase
      .from('UserRoles')
      .select('Role, FullName')
      .eq('UserId', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error('Không tra được vai trò người dùng:', error);
          setRole(null);
          setFullName(null);
          setRoleResolvedFor(userId);
          return;
        }
        if (data?.Role && !isAppRole(data.Role)) {
          console.error(`Vai trò "${data.Role}" không hợp lệ. Cần áp migration 60 để chuyển sang vai trò mới.`);
        }
        setRole(isAppRole(data?.Role) ? data.Role : null);
        setFullName(data?.FullName ?? null);
        setRoleResolvedFor(userId);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const signIn = useCallback(async (usernameOrEmail: string, password: string) => {
    const cleanInput = usernameOrEmail.trim();
    if (!cleanInput.includes('@')) {
      await signInWithUsername(cleanInput, password);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanInput,
      password,
    });
    if (error) {
      if (error.message.includes('Invalid login credentials')) {
        throw new Error('Tên đăng nhập / Email hoặc mật khẩu không chính xác.');
      }
      if (error.message.includes('Email not confirmed')) {
        throw new Error('Tài khoản chưa xác nhận. Vui lòng liên hệ quản trị hệ thống.');
      }
      throw new Error(error.message);
    }
  }, []);

  const signOut = useCallback(async () => {
    // Máy dùng chung không giữ lại danh sách tệp của người vừa đăng xuất
    clearCachedEntries();
    clearDriveAccess();
    clearAllLocalPiiCaches();
    setActiveCacheUserId(null);
    await supabase.auth.signOut();
    setRole(null);
    setFullName(null);
    setRoleResolvedFor(null);
  }, []);

  const value = useMemo<AuthContextType>(() => {
    const isMasterAdmin = role === 'master_admin';
    const isUserAdmin = role === 'user_admin';
    const isAdmin = isMasterAdmin;
    const isUser = role === 'user';

    return {
      session,
      user: session?.user ?? null,
      role,
      fullName,
      isMasterAdmin,
      isUserAdmin,
      isAdmin,
      isUser,
      can: (capability: Capability) => canRole(role, capability),
      roleLoading: userId !== null && roleResolvedFor !== userId,
      loading,
      signIn,
      signOut,
    };
  }, [session, userId, role, fullName, roleResolvedFor, loading, signIn, signOut]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
