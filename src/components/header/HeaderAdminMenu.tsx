import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_NAV } from '../../lib/adminNav';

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

export function HeaderAdminMenu() {
  const { can } = useAuth();
  const pathname = useSafeLocation();
  const navigate = useSafeNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!can('user.manage')) return null;

  const items = ADMIN_NAV.filter(item => !item.capability || can(item.capability));
  const isAdminActive = pathname === '/admin' || pathname.startsWith('/admin/');

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Quản trị"
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
          isAdminActive
            ? 'bg-accent-soft text-accent border-accent/40'
            : 'border-line/70 bg-surface/70 hover:bg-surface hover:border-accent/50 text-ink'
        }`}
      >
        <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Quản trị</span>
        <ChevronDown className={`w-3 h-3 text-ink-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Quản trị hệ thống"
          className="absolute right-0 top-full mt-1.5 w-60 rounded-2xl border border-line bg-panel p-1.5 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-150 space-y-0.5"
        >
          {items.map(item => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname.replace(/\/+$/, '') === item.path
              : pathname === item.path || pathname.startsWith(`${item.path}/`);
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setOpen(false);
                  navigate(item.path);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-ink-muted hover:bg-surface hover:text-ink'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
