import { ReportCenterMenu } from './ReportCenterMenu';
import { NavLink } from 'react-router';
import { ContactRound, IdCard, LayoutDashboard, TableProperties, UsersRound } from 'lucide-react';
import type { ReportPage } from '../../lib/reportPages';

const icons = {
  department: LayoutDashboard, team: UsersRound,
  kpi: TableProperties, business: ContactRound, transactions: IdCard,
};

interface Props {
  pages: ReportPage[];
  onSelect?: () => void;
}

export function ReportsNavigation({ pages, onSelect }: Props) {
  const links = (admin: boolean) => pages.filter(page => page.path.startsWith('/admin/') === admin).map(page => {
    if (page.id === 'center') return <ReportCenterMenu key={page.id} onSelect={onSelect} />;
    const Icon = icons[page.id];
    return (
      <NavLink key={page.id} to={page.path} end onClick={onSelect}
        className="flex min-h-11 items-center gap-3 px-3 rounded-lg text-sm font-semibold text-ink-muted hover:bg-surface aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent focus-visible:outline-accent">
        <Icon size={18} aria-hidden="true" />
        {page.label}
      </NavLink>
    );
  });
  const management = links(true);
  return (
    <nav className="p-3 space-y-1" aria-label="Điều hướng báo cáo">
      {links(false)}
      {management.length > 0 && (
        <section aria-label="Quản trị" className="mt-4 pt-4 space-y-1 border-t border-line">
          <h2 className="px-3 pb-1 text-sm font-bold text-ink">Quản trị</h2>
          {management}
        </section>
      )}
    </nav>
  );
}
