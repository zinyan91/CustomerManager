import { ReportCenterMenu } from './ReportCenterMenu';
import { ReportMenu } from './ReportMenu';
import { NavLink, useLocation } from 'react-router';
import { ContactRound, LayoutDashboard, TableProperties, UsersRound } from 'lucide-react';
import type { ReportPage } from '../../lib/reportPages';

const icons = {
  department: LayoutDashboard, team: UsersRound,
  kpi: TableProperties,
};

interface Props {
  pages: ReportPage[];
  onSelect?: () => void;
}

export function ReportsNavigation({ pages, onSelect }: Props) {
  const { pathname } = useLocation();
  const staff = pages.filter(page => page.id === 'business' || page.id === 'transactions');
  const current = staff.find(page => page.path === pathname.replace(/\/+$/, ''))?.id ?? null;
  const links = pages.map(page => {
    if (page.id === 'business' || page.id === 'transactions') return null;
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
  return (
    <nav className="p-3 space-y-1" aria-label="Điều hướng báo cáo">
      {links}
      {staff.length > 0 && <ReportMenu title="Nhân sự" menuId="staff-menu" icon={ContactRound}
        items={staff} current={current} onSelect={onSelect} />}
    </nav>
  );
}
