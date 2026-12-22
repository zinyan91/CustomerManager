import { useState } from 'react';
import { ReportCenterMenu } from './ReportCenterMenu';
import { ReportMenu } from './ReportMenu';
import { searchReportPages } from '../../lib/searchReportPages';
import { Link, NavLink, useLocation } from 'react-router';
import { Sparkles, ArrowUpRight, Search, ClipboardList, ContactRound, LayoutDashboard, MessagesSquare, ShieldCheck, TableProperties, UsersRound } from 'lucide-react';
import { ADMIN_NAV } from '../../lib/adminNav';
import type { ReportPage } from '../../lib/reportPages';

const icons = {
  studio: Sparkles, department: LayoutDashboard, team: UsersRound, progress: ClipboardList,
  chat: MessagesSquare,
};

interface Props {
  pages: ReportPage[];
  unread?: number;
  onSelect?: () => void;
}

export function ReportsNavigation({ pages, onSelect, unread = 0 }: Props) {
  const [query, setQuery] = useState('');
  const results = query.trim() ? searchReportPages(pages, query) : null;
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
    <nav className="reports-nav text-sidebar leading-5" aria-label="Điều hướng Trung tâm điều hành">
      <label className="reports-search">
        <Search size={16} aria-hidden="true" />
        <input type="search" aria-label="Tìm trong menu" placeholder="Tìm trong menu" value={query}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Escape') setQuery(''); }} />
      </label>
      {results ? (
        <div className="reports-matches">
          {results.map(result => (
            <Link key={result.path} to={result.path} onClick={() => { setQuery(''); onSelect?.(); }}>
              {result.label}<ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          ))}
          {!results.length && <p role="status" className="px-3 py-2">Không tìm thấy mục phù hợp.</p>}
        </div>
      ) : links}
    </nav>
  );
}
