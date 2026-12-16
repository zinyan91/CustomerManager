import { ReportCenterMenu } from './ReportCenterMenu';
import { ReportMenu } from './ReportMenu';
import { NavLink, useLocation } from 'react-router';
import { ContactRound, LayoutDashboard, MessagesSquare, TableProperties, UsersRound } from 'lucide-react';
import type { ReportPage } from '../../lib/reportPages';

const icons = {
  department: LayoutDashboard, team: UsersRound,
  chat: MessagesSquare,
};

interface Props {
  pages: ReportPage[];
  unread?: number;
  onSelect?: () => void;
}

export function ReportsNavigation({ pages, onSelect, unread = 0 }: Props) {
  const { pathname } = useLocation();
  const staff = pages.filter(page => page.id === 'business' || page.id === 'transactions');
  const kpi = pages.filter(page => page.id === 'kpi' || page.id === 'rbo');
  const current = pages.find(page => page.path === pathname.replace(/\/+$/, ''))?.id ?? null;
  const links = pages.map(page => {
    if (page.id === 'transactions' || page.id === 'rbo') return null;
    if (page.id === 'business') return <ReportMenu key={page.id} title="Nhân sự" menuId="staff-menu"
      icon={ContactRound} items={staff} current={staff.find(item => item.id === current)?.id ?? null} onSelect={onSelect} />;
    if (page.id === 'kpi') return <ReportMenu key={page.id} title="Dữ liệu KPI" menuId="kpi-menu"
      icon={TableProperties} items={kpi} current={kpi.find(item => item.id === current)?.id ?? null} onSelect={onSelect} />;
    if (page.id === 'center') return <ReportCenterMenu key={page.id} onSelect={onSelect} />;
    const Icon = icons[page.id];
    return (
      <NavLink key={page.id} to={page.path} end onClick={onSelect}
        className="flex min-h-11 items-center gap-3 px-3 rounded-lg text-sm font-semibold text-ink-muted hover:bg-surface aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent focus-visible:outline-accent">
        <Icon size={18} aria-hidden="true" />
        {page.label}
        {page.id === 'chat' && unread > 0 && <span aria-label={`${unread} tin nhắn mới`}
          className="ml-auto rounded-full bg-accent px-2 text-xs leading-5 text-accent-ink">{unread}</span>}
      </NavLink>
    );
  });
  return (
    <nav className="p-3 space-y-1" aria-label="Điều hướng Trung tâm điều hành">
      {links}
    </nav>
  );
}
