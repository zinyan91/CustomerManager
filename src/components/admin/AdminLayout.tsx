import { Link, Outlet, useLocation } from 'react-router';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_NAV } from '../../lib/adminNav';
import { LoginView } from '../LoginView';

export function AdminLayout() {
  const { session, loading, roleLoading, can } = useAuth();
  const { pathname } = useLocation();
  if (loading || roleLoading) {
    return <div role="status" aria-label="Đang tải quản trị" className="flex justify-center py-16">
      <Loader2 className="h-6 w-6 animate-spin text-accent" />
    </div>;
  }
  if (!session) return <LoginView />;
  if (!can('user.manage')) {
    return <div role="alert" className="flex items-center gap-2 p-5 text-sm text-ink">
      <ShieldAlert className="h-4 w-4 shrink-0" />
      <span>Chỉ Master Admin và User Admin vào được khu quản trị.</span>
    </div>;
  }
  const navItems = ADMIN_NAV.filter(item => !item.capability || can(item.capability));
  return <section aria-label="Quản trị" className="admin-workspace min-w-0 p-4 sm:p-5 text-ink space-y-4">
    <nav aria-label="Điều hướng quản trị" className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-line/70">
      {navItems.map(item => {
        const Icon = item.icon;
        const active = item.exact
          ? pathname.replace(/\/+$/, '') === item.path
          : pathname === item.path || pathname.startsWith(`${item.path}/`);
        return (
          <Link
            key={item.id}
            to={item.path}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--r-control)] text-xs font-semibold transition-colors ${
              active
                ? 'bg-accent text-accent-ink'
                : 'bg-surface border border-line/70 text-ink-muted hover:text-ink hover:bg-panel-muted/60'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
    <Outlet />
  </section>;
}
