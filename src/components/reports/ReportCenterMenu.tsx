import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { BarChart3, ChevronDown } from 'lucide-react';
import { reportTabs, selectedReport } from '../../lib/reportTabs';
import { reportCenterTabPath } from '../../lib/routes';

export function ReportCenterMenu({ onSelect }: { onSelect?: () => void }) {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const current = pathname.replace(/\/+$/, '') === '/hub/reports' ? selectedReport(params.get('tab')) : null;
  const [toggle, setToggle] = useState({ current, expanded: !!current });
  const expanded = toggle.current === current ? toggle.expanded : !!current;

  return (
    <div>
      <button type="button" aria-expanded={expanded} aria-controls="reports-menu"
        onClick={() => setToggle({ current, expanded: !expanded })}
        className="flex min-h-11 w-full items-center gap-3 px-3 rounded-lg text-sm font-semibold text-ink-muted hover:bg-surface cursor-pointer aria-expanded:text-accent">
        <BarChart3 size={18} aria-hidden="true" />
        Trung tâm báo cáo
        <ChevronDown size={15} className={expanded ? 'ml-auto rotate-180' : 'ml-auto'} aria-hidden="true" />
      </button>
      <div id="reports-menu" hidden={!expanded} className="ml-5 pl-2 border-l border-line">
        {reportTabs.map(({ id, label }) => (
          <Link key={id} to={reportCenterTabPath(id)} aria-current={current === id ? 'page' : undefined}
            onClick={onSelect}
            className="flex items-center min-h-10 py-2 px-3 rounded-lg text-sm text-ink-muted hover:bg-surface aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent aria-[current=page]:font-semibold">
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
