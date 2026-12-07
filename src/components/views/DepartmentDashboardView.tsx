import { useState } from 'react';
import { Link } from 'react-router';
import { BarChart3, TrendingUp } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useDepartmentDashboard } from '../../hooks/useDepartmentDashboard';
import { useLeaderReports } from '../../hooks/useLeaderReports';
import { useOptionalModules } from '../../context/ModulesContext';
import { canOpenPath } from '../../lib/modules';
import { portfolioFromReports } from '../../lib/dashboard/portfolioStructure';
import { DashboardPortfolioStructure } from '../dashboard/DashboardPortfolioStructure';
import { DashboardBusinessResultPanel, DashboardLeaderReports } from '../dashboard/DashboardLeaderReports';
import { DepartmentAlertPanels } from '../dashboard/DepartmentAlertPanels';
import { reportCenterTabPath } from '../../lib/routes';
import { ErrorState, EmptyState, LoadingState } from '../ui/FeedbackStates';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';
import { Button } from '../ui/Button';

const metrics = [
  { id: 'debt', label: 'Tổng dư nợ', unit: ' đ', color: 'border-accent/40 shadow-accent/15' },
  { id: 'customers', label: 'Khách hàng có dư nợ', unit: '', color: 'border-pos/40 shadow-pos/15' },
  { id: 'riskShare', label: 'Tỷ lệ dư nợ nhóm 2–5', unit: '%', color: 'border-warn/40 shadow-warn/15' },
] as const;

type Metric = (typeof metrics)[number];

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });
const periodLabel = (period: string) => `${period.slice(5, 7)}/${period.slice(0, 4)}`;
const renderValue = (value: number | null, metric: Metric) => value === null ? '—' : `${number.format(value)}${metric.unit}`;

export function DepartmentDashboardView() {
  const data = useDepartmentDashboard();
  const leader = useLeaderReports(true);
  const modules = useOptionalModules();
  const showReportLink = modules ? canOpenPath(modules.allowed, reportCenterTabPath('debt'), modules.disabledFeatures) : true;
  const [metric, setMetric] = useState<Metric>(metrics[0]);
  const { current, previous } = data;
  const monthLabel = previous ? periodLabel(previous.period) : '';
  return (
    <div data-workspace-page className="min-w-0 bg-panel pb-6">
      <WorkspacePageHeader title="Tổng quan phòng" icon={TrendingUp} actions={showReportLink &&
        <Link to={reportCenterTabPath('debt')} className="text-sm font-semibold text-accent hover:underline">
          Mở Trung tâm báo cáo
        </Link>
      } />
      <div className="px-4 pt-4">
        <DashboardBusinessResultPanel chart showReportLink={showReportLink} />
      </div>
      {data.loading ? <LoadingState /> : data.error ? <ErrorState message={data.error} onRetry={data.reload} /> :
        !current ? <EmptyState title="Chưa có báo cáo nợ" action={showReportLink &&
          <Link className="text-sm font-semibold text-accent hover:underline" to={reportCenterTabPath('debt')}>Mở Báo cáo nợ</Link>
        } /> : (
          <div className="grid gap-4 px-4 py-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <span>Kỳ báo cáo nợ</span>
                <select className="rounded-md border border-line bg-panel px-2.5 py-1.5 text-ink" value={current.period}
                  onChange={event => data.selectPeriod(event.target.value)}>
                  {data.trend.map(point => <option key={point.period} value={point.period}>{periodLabel(point.period)}</option>)}
                </select>
              </label>
              <Button size="sm" variant="secondary" onClick={data.reload}>Làm mới</Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {metrics.map(item => {
                const value = current[item.id];
                const before = previous?.[item.id] ?? null;
                const difference = value !== null && before !== null ? value - before : null;
                const delta = difference === null ? null : `${difference > 0 ? '+' : ''}${number.format(difference)}${item.id === 'riskShare' ? ' đpt' : item.unit}`;
                const className = `min-w-0 rounded-xl border bg-panel px-4 py-3 shadow-sm ${item.color}`;
                const content = (
                  <>
                    <div className="text-sm text-ink-muted">{item.label}</div>
                    <div className="text-xl font-semibold tabular-nums break-words">{renderValue(value, item)}</div>
                    {delta !== null && <div className="mt-1 text-xs text-ink-muted">{delta} so với {monthLabel}</div>}
                  </>
                );
                return showReportLink ? (
                  <Link key={item.id} to={`${reportCenterTabPath('debt')}&period=${encodeURIComponent(current.period)}`}
                    className={`${className} hover:bg-panel-muted`}>{content}</Link>
                ) : <div key={item.id} className={className}>{content}</div>;
              })}
            </div>
            <section className="min-w-0 rounded-xl border border-line">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold"><BarChart3 size={16} aria-hidden="true" /> Biến động theo kỳ</h2>
                <select aria-label="Chỉ tiêu trên biểu đồ" className="rounded-md border border-line bg-panel px-2 py-1 text-sm"
                  value={metric.id} onChange={event => setMetric(metrics.find(item => item.id === event.target.value) ?? metrics[0])}>
                  {metrics.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </header>
              <div className="h-72 min-w-0 p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.displayedTrend} margin={{ right: 12, top: 8 }}>
                    <CartesianGrid vertical={false} stroke="var(--color-line)" />
                    <XAxis dataKey="period" tickFormatter={periodLabel} tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }} allowDecimals={metric.id !== 'customers'}
                      tickFormatter={value => metric.id === 'riskShare' ? `${number.format(value)}%` : compact.format(value)} />
                    <Tooltip labelFormatter={label => typeof label === 'string' ? periodLabel(label) : label} formatter={value => [renderValue(Number(value), metric), metric.label]}
                      contentStyle={{ background: 'var(--color-panel)', borderColor: 'var(--color-line)', color: 'var(--color-ink)' }} />
                    <Line dataKey={metric.id} stroke="var(--color-accent)" strokeWidth={2} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        )}
      <div className="grid min-w-0 gap-4 px-4 pb-4">
        <DashboardPortfolioStructure cardBg="bg-panel" formatMoney={value => number.format(value)}
          {...portfolioFromReports(data.debt, leader.reports?.disbursement.data)} />
        <DepartmentAlertPanels showReportLink={showReportLink} />
        <DashboardLeaderReports department showReportLink={showReportLink}
          reports={leader.reports} loading={leader.loading} onReload={leader.reload} />
      </div>
    </div>
  );
}
