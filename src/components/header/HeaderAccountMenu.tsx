import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Check, ChevronDown, ChevronRight, LogOut, Search, Settings, ShieldCheck, User, Users, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../context/LanguageContext';
import { useUserScope } from '../../context/UserScopeContext';
import { ROUTE_OF } from '../../lib/routes';

interface HeaderAccountMenuProps {
  showUserScope?: boolean;
  onSignOut: () => void;
}

function useSafeLocation(): string {
  try {
    return useLocation().pathname;
  } catch {
    return '';
  }
}

function useSafeNavigate(): (path: string) => void {
  try {
    return useNavigate();
  } catch {
    return () => {};
  }
}

function nameInitials(fullName: string | null | undefined, email: string | null | undefined): string {
  const clean = (fullName ?? '').trim();
  if (clean) {
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }
  return (email ?? 'TK').slice(0, 2).toUpperCase();
}

function roleBadge(role: string) {
  if (role === 'master_admin') {
    return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-accent-soft text-accent">Master</span>;
  }
  if (role === 'user_admin') {
    return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-accent-soft text-accent">Admin</span>;
  }
  if (role === 'unassigned') {
    return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-warn-soft text-warn">Chung</span>;
  }
  return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-pos-soft text-pos">User</span>;
}

export function HeaderAccountMenu({ showUserScope = true, onSignOut }: HeaderAccountMenuProps) {
  const { user, role, fullName, isAdmin, can } = useAuth();
  const { t } = useLang();
  const { managedUsers, selectedUserId, setSelectedUserId, selectedUser, error } = useUserScope();
  const pathname = useSafeLocation();
  const navigate = useSafeNavigate();

  const [open, setOpen] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [search, setSearch] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
    setScopeOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setScopeOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setScopeOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const canSwitchScope = showUserScope && can('scope.switch');

  const roleLabel = role === 'master_admin'
    ? 'Master Admin'
    : role === 'user_admin'
      ? 'User Admin'
      : role === 'user'
        ? t('header.roleBanker')
        : t('header.roleNone');

  const scopeLabel = selectedUserId === 'all'
    ? 'Tất cả tài khoản'
    : selectedUserId === 'unassigned'
      ? 'Chưa phân công'
      : selectedUserId === user?.id
        ? 'Tài khoản của tôi'
        : selectedUser?.fullName || 'Đã chọn';

  const totalCustomers = useMemo(
    () => managedUsers.reduce((sum, u) => sum + (u.customerCount || 0), 0),
    [managedUsers],
  );

  const filteredUsers = useMemo(() => {
    if (!search.trim()) return managedUsers;
    const q = search.toLowerCase().trim();
    return managedUsers.filter(
      u => u.fullName.toLowerCase().includes(q) || u.role.toLowerCase().includes(q),
    );
  }, [managedUsers, search]);

  const initials = nameInitials(fullName, user?.email);
  const displayName = fullName || user?.email || 'Tài khoản';
  const subLabel = canSwitchScope && selectedUserId !== 'all' ? `Xem: ${scopeLabel}` : roleLabel;
  const isSettingsActive = pathname === ROUTE_OF.settings;

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => {
          setOpen(prev => !prev);
          setScopeOpen(false);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Tài khoản"
        className="flex items-center gap-2 p-1 sm:pr-2.5 rounded-2xl border border-line/80 bg-surface/70 hover:bg-surface hover:border-accent/50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
      >
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-accent text-accent-ink flex items-center justify-center text-xs font-bold uppercase shrink-0">
          {initials}
        </div>
        <div className="text-left hidden lg:block leading-tight max-w-[140px]">
          <div className="text-xs font-bold text-ink truncate">{displayName}</div>
          <div className="text-[10px] text-accent font-medium truncate">{subLabel}</div>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-ink-muted hidden sm:block transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Menu tài khoản"
          className="absolute right-0 top-full mt-1.5 w-72 sm:w-80 rounded-2xl border border-line bg-panel p-1.5 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="px-3 py-2.5 border-b border-line/60 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink truncate">{displayName}</span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-accent-soft text-accent shrink-0">
                {isAdmin && <ShieldCheck className="w-3 h-3" aria-hidden="true" />}
                {roleLabel}
              </span>
            </div>
            {user?.email && (
              <div className="text-[11px] font-mono text-ink-faint truncate">{user.email}</div>
            )}
          </div>

          <div className="p-1 space-y-0.5">
            {canSwitchScope && (
              <div className="space-y-1">
                <button
                  type="button"
                  role="menuitem"
                  aria-expanded={scopeOpen}
                  onClick={() => setScopeOpen(prev => !prev)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium text-ink hover:bg-surface transition-colors text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Users className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                    <span className="truncate">Chuyển đổi tài khoản</span>
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-ink-muted shrink-0">
                    <span className="max-w-[95px] truncate font-semibold text-accent">{scopeLabel}</span>
                    <ChevronRight className={`w-3.5 h-3.5 transition-transform duration-150 ${scopeOpen ? 'rotate-90' : ''}`} aria-hidden="true" />
                  </span>
                </button>

                {scopeOpen && (
                  <div className="mx-1 p-1.5 rounded-xl border border-line/70 bg-surface/70 space-y-1.5">
                    {error && <p role="alert" className="px-1 text-[10px] text-neg">{error}</p>}
                    <div className="relative flex items-center">
                      <Search className="w-3 h-3 text-ink-faint absolute left-2 pointer-events-none" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Tìm tên cán bộ..."
                        className="w-full pl-7 pr-6 py-1 rounded-lg bg-panel border border-line text-ink text-xs focus:outline-none focus:border-accent"
                        autoFocus
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          aria-label="Xóa tìm kiếm tài khoản"
                          className="absolute right-1.5 text-ink-faint hover:text-ink p-0.5 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUserId('all');
                          setScopeOpen(false);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                          selectedUserId === 'all'
                            ? 'bg-accent-soft text-accent font-bold'
                            : 'hover:bg-panel text-ink font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Tất cả tài khoản</span>
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          <span className="text-[11px] text-ink-muted font-mono">{totalCustomers} KH</span>
                          {selectedUserId === 'all' && <Check className="w-3.5 h-3.5 text-accent" />}
                        </span>
                      </button>

                      {filteredUsers.map((u) => {
                        const isSelected = selectedUserId === u.userId;
                        return (
                          <button
                            key={u.userId}
                            type="button"
                            onClick={() => {
                              setSelectedUserId(u.userId);
                              setScopeOpen(false);
                              setOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-accent-soft text-accent font-bold'
                                : 'hover:bg-panel text-ink font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0 pr-2">
                              <User className="w-3.5 h-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                              <span className="truncate">{u.userId === user?.id ? `${u.fullName} (tôi)` : u.fullName}</span>
                              {roleBadge(u.role)}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              <span className="text-[11px] text-ink-muted font-mono">{u.customerCount} KH</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-accent" />}
                            </span>
                          </button>
                        );
                      })}

                      {filteredUsers.length === 0 && (
                        <div className="text-center py-3 text-xs text-ink-faint">
                          Không tìm thấy tài khoản nào khớp.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigate(ROUTE_OF.settings);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left transition-colors cursor-pointer ${
                isSettingsActive
                  ? 'bg-accent-soft text-accent font-semibold'
                  : 'text-ink-muted hover:bg-surface hover:text-ink'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Cài đặt hệ thống</span>
            </button>

            <div className="h-px bg-line/60 my-1" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neg hover:bg-neg-soft/40 transition-colors text-left cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('header.signOut')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
