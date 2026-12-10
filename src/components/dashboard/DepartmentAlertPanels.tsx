import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useDepartmentAlerts, type DepartmentAlertsState } from '../../hooks/useDepartmentAlerts';
import { useReportOfficers } from '../../hooks/useReportOfficers';
import type { DepartmentAlertRow } from '../../lib/dashboard/departmentAlerts';
import { normalizeCif } from '../../lib/loanTracking/management';
import { reportCenterTabPath } from '../../lib/routes';
import { fmtDate } from '../../lib/utils';
import { PANEL } from '../../lib/uiClasses';
import { DepartmentAlertTable } from './DepartmentAlertTable';

const ALERT_TABS = [
  { id: 'rate', label: 'Điều chỉnh lãi suất', dotClass: 'bg-accent' },
  { id: 'kunn', label: 'KUNN đến hạn', dotClass: 'bg-warn' },
  { id: 'credit', label: 'HMTD hết hạn', dotClass: 'bg-kpi-cust' },
  { id: 'collateral', label: 'Định giá TSBĐ', dotClass: 'bg-kpi-collateral' },
] as const;
const ALERT_ID = 'department-alert';
type AlertTab = (typeof ALERT_TABS)[number]['id'];
type AlertFilter = 'all' | 'expired' | 'upcoming';

interface PanelProps {
  rows?: DepartmentAlertRow[];
  error: string;
  unavailable?: boolean;
  period?: string;
  path: string;
  showReportLink: boolean;
  managerName: (code: string) => string;
  filter: AlertFilter;
  onFilterChange: (filter: AlertFilter) => void;
}

function filterButtonClass(id: AlertFilter, active: boolean, count: number): string {
  const base = 'rounded-md border px-2.5 py-1 transition-colors cursor-pointer';
  if (id === 'expired' && count > 0) {
    return `${base} ${active ? 'border-neg bg-neg-soft text-neg font-semibold' : 'border-neg/40 bg-neg-soft/50 text-neg font-medium hover:bg-neg-soft'}`;
  }
  if (id === 'upcoming' && count > 0) {
    return `${base} ${active ? 'border-warn bg-warn-soft text-warn font-semibold' : 'border-warn/40 text-warn hover:bg-warn-soft/50'}`;
  }
  return `${base} ${active ? 'border-accent bg-accent-soft text-accent font-semibold' : 'border-line text-ink-muted hover:text-ink'}`;
}

function DepartmentAlertPanel({ rows, error, unavailable, period, path, showReportLink, managerName, filter, onFilterChange }: PanelProps) {
  const expired = rows?.filter(row => row.daysLeft < 0).length ?? 0;
  const upcoming = (rows?.length ?? 0) - expired;
  const visible = rows?.filter(row => filter === 'all' || (filter === 'expired' ? row.daysLeft < 0 : row.daysLeft >= 0));

  if (error) return <p role="alert" className="p-4 text-sm text-neg">{error}</p>;
  if (unavailable) return <p className="p-4 text-sm text-ink-muted">Chưa nạp báo cáo khoản vay.</p>;
  if (!rows) return <p className="p-4 text-sm text-ink-muted">Đang tải…</p>;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2 text-xs">
        <div className="flex flex-wrap gap-2">
          {([
            ['all', 'Tất cả', rows.length],
            ['expired', 'Quá hạn', expired],
            ['upcoming', 'Sắp đến hạn', upcoming],
          ] as const).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => onFilterChange(id)}
              className={filterButtonClass(id, filter === id, count)}
            >
              {label} ({count})
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {period && <span className="tabular-nums text-ink-muted">{fmtDate(period)}</span>}
          {showReportLink && <Link className="font-semibold text-accent hover:underline" to={path}>Xem báo cáo</Link>}
        </div>
      </div>
      {!visible?.length ? <p className="px-4 py-4 text-sm text-ink-muted">Không có khoản phù hợp.</p> :
        <DepartmentAlertTable rows={visible} managerName={managerName} titleId={`${ALERT_ID}-title`} />}
    </>
  );
}

interface DepartmentAlertPanelsProps {
  showReportLink: boolean;
  alertsData?: DepartmentAlertsState;
  focusOverdueSignal?: number;
}

function DepartmentAlertPanelsContent({ showReportLink, alertsData, focusOverdueSignal }: DepartmentAlertPanelsProps & { alertsData: DepartmentAlertsState }) {
  const { alerts, rate, alertError, rateError } = alertsData;
  const officers = useReportOfficers();
  const [active, selectTab] = useState<AlertTab>('rate');
  const [filters, setFilters] = useState<Partial<Record<AlertTab, AlertFilter>>>({});

  const tabs = ALERT_TABS.map(tab => {
    const rows = tab.id === 'rate' ? rate?.rows : alerts?.[tab.id];
    return { ...tab, rows, label: rows ? `${tab.label} (${rows.length})` : tab.label };
  });

  useEffect(() => {
    if (!focusOverdueSignal) return;
    const currentTab = tabs.find(t => t.id === active);
    const currentHasOverdue = currentTab?.rows?.some(r => r.daysLeft < 0) ?? false;
    const targetTab = currentHasOverdue ? currentTab : tabs.find(t => t.rows?.some(r => r.daysLeft < 0));
    if (targetTab) {
      selectTab(targetTab.id);
      setFilters(current => ({ ...current, [targetTab.id]: 'expired' }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusOverdueSignal]);

  const allRows = tabs.flatMap(t => t.rows ?? []);
  const overdueCount = allRows.filter(r => r.daysLeft < 0).length;
  const topBorderClass = overdueCount > 0
    ? 'border-t-2 border-t-neg'
    : allRows.length > 0
      ? 'border-t-2 border-t-warn'
      : 'border-t-2 border-t-line';

  const managerName = (cif: string) => officers.names[officers.codes.get(normalizeCif(cif)) ?? ''] ?? '—';

  return (
    <section aria-labelledby={`${ALERT_ID}-title`} className={`${PANEL} ${topBorderClass} min-w-0 overflow-hidden`}>
      <h2 id={`${ALERT_ID}-title`} className="border-b border-line px-4 py-3 text-sm font-semibold">Cảnh báo đến hạn</h2>
      <div
        role="tablist"
        aria-label="Nhóm cảnh báo đến hạn"
        data-workspace-panel
        className="flex items-center gap-1.5 overflow-x-auto border-b border-line bg-surface px-4 py-2"
      >
        {tabs.map((item, index) => {
          const isSelected = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${ALERT_ID}-tab-${item.id}`}
              aria-selected={isSelected}
              aria-controls={`${ALERT_ID}-panel-${item.id}`}
              onClick={() => selectTab(item.id)}
              onKeyDown={e => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  const step = e.key === 'ArrowRight' ? 1 : -1;
                  const next = tabs[(index + step + tabs.length) % tabs.length].id;
                  selectTab(next);
                  document.getElementById(`${ALERT_ID}-tab-${next}`)?.focus();
                }
              }}
              tabIndex={isSelected ? 0 : -1}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[var(--r-control)] px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
                isSelected
                  ? 'bg-accent text-accent-ink shadow-2xs'
                  : 'text-ink-muted hover:bg-panel hover:text-ink'
              }`}
            >
              <span
                aria-hidden="true"
                className={`inline-block h-2 w-2 rounded-full ${isSelected ? 'bg-accent-ink' : item.dotClass}`}
              />
              {item.label}
            </button>
          );
        })}
      </div>
      {officers.error && <p role="alert" className="px-4 py-2 text-sm text-neg">{officers.error}</p>}
      {tabs.map(({ id, rows }) => (
        <div key={id} role="tabpanel" id={`${ALERT_ID}-panel-${id}`} aria-labelledby={`${ALERT_ID}-tab-${id}`} hidden={id !== active}>
          {id === active && (
            <DepartmentAlertPanel
              rows={rows}
              error={id === 'rate' ? rateError : alertError}
              unavailable={id === 'rate' && rate === null}
              period={id === 'rate' ? rate?.period : undefined}
              path={id === 'rate' ? reportCenterTabPath('loan-tracking') : `${reportCenterTabPath('alerts')}&alert=${id}`}
              showReportLink={showReportLink}
              managerName={managerName}
              filter={filters[id] ?? 'all'}
              onFilterChange={filter => setFilters(current => ({ ...current, [id]: filter }))}
            />
          )}
        </div>
      ))}
    </section>
  );
}

function DepartmentAlertPanelsWithHook(props: Omit<DepartmentAlertPanelsProps, 'alertsData'>) {
  const alertsData = useDepartmentAlerts();
  return <DepartmentAlertPanelsContent {...props} alertsData={alertsData} />;
}

export function DepartmentAlertPanels({ alertsData, ...props }: DepartmentAlertPanelsProps) {
  if (alertsData) {
    return <DepartmentAlertPanelsContent {...props} alertsData={alertsData} />;
  }
  return <DepartmentAlertPanelsWithHook {...props} />;
}
