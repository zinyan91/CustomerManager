import { useState } from 'react';
import { ReportCenterMenu } from './ReportCenterMenu';
import { ReportMenu } from './ReportMenu';
import { NavLink, useLocation } from 'react-router';
import { ClipboardList, ContactRound, LayoutDashboard, MessagesSquare, ShieldCheck, Sparkles, TableProperties, UsersRound } from 'lucide-react';
import { ADMIN_NAV } from '../../lib/adminNav';
import type { ReportPage } from '../../lib/reportPages';

const icons = {
  department: LayoutDashboard, team: UsersRound, progress: ClipboardList,
  chat: MessagesSquare,
};

interface Props {
  pages: ReportPage[];
  unread?: number;
  onSelect?: () => void;
  onFelix?: () => void;
  felixOpen?: boolean;
}

export function ReportsNavigation({ pages, onSelect, unread = 0, onFelix, felixOpen }: Props) {
  const location = useLocation();
  const { pathname } = location;
  const staff = pages.filter(page => page.id === 'business' || page.id === 'transactions');
  const kpi = pages.filter(page => page.id === 'kpi' || page.id === 'rbo');
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  const current = pages.find(page => page.path === path)?.id ?? null;
  const admin = ADMIN_NAV.find(item => item.path === path)?.id ?? null;
  const active = admin ? 'admin' : current === 'rbo' ? 'kpi' : current === 'transactions' ? 'business' : current;
  const [choice, setChoice] = useState<{ location: typeof location; id: ReportPage['id'] | null } | null>(null);
  const open = choice?.location === location ? choice.id : active;
  const control = (id: ReportPage['id']) => ({
    expanded: open === id,
    onToggle: () => setChoice({ location, id: open === id ? null : id }),
  });
  const links = pages.map(page => {
    if (page.id === 'transactions' || page.id === 'rbo') return null;
    if (page.id === 'business') return <ReportMenu key={page.id} {...control(page.id)} title="Nhân sự" menuId="staff-menu"
      icon={ContactRound} items={staff} current={staff.find(item => item.id === current)?.id ?? null} onSelect={onSelect} />;
    if (page.id === 'kpi') return <ReportMenu key={page.id} {...control(page.id)} title="Dữ liệu KPI" menuId="kpi-menu"
      icon={TableProperties} items={kpi} current={kpi.find(item => item.id === current)?.id ?? null} onSelect={onSelect} />;
    if (page.id === 'admin') return <ReportMenu key={page.id} {...control(page.id)} title={page.label} menuId="admin-menu"
      icon={ShieldCheck} items={ADMIN_NAV} current={admin} onSelect={onSelect} />;
    if (page.id === 'center') return <ReportCenterMenu key={page.id} {...control(page.id)} onSelect={onSelect} />;
    const Icon = icons[page.id];
    return (
      <NavLink key={page.id} to={page.path} end onClick={onSelect}
        className="flex min-h-11 items-center gap-3 px-3 rounded-lg font-semibold text-ink-muted hover:bg-surface aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent focus-visible:outline-accent">
        <Icon size={18} aria-hidden="true" />
        {page.label}
        {page.id === 'chat' && unread > 0 && <span aria-label={`${unread} tin nhắn mới`}
          className="ml-auto rounded-full bg-accent px-2 text-xs leading-5 text-accent-ink">{unread}</span>}
      </NavLink>
    );
  });
  return (
    <nav className="p-3 space-y-1 text-[length:var(--fs-menu)] leading-5" aria-label="Điều hướng Trung tâm điều hành">
      {links}
      {onFelix && <button type="button" onClick={onFelix} aria-expanded={felixOpen}
        className="flex min-h-11 w-full items-center gap-3 px-3 rounded-lg font-semibold text-ink-muted hover:bg-surface cursor-pointer aria-expanded:bg-accent-soft aria-expanded:text-accent">
        <Sparkles size={18} aria-hidden="true" />Trợ lý Felix
      </button>}
    </nav>
  );
}
