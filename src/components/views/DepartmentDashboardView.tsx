import { useState } from 'react';
import { RefreshCw, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../lib/permissions';
import { useBusinessResultSheet } from '../../hooks/useBusinessResultSheet';
import { useDepartmentAlerts } from '../../hooks/useDepartmentAlerts';
import { useDepartmentDashboard } from '../../hooks/useDepartmentDashboard';
import { useLeaderReports } from '../../hooks/useLeaderReports';
import { portfolioFromReports } from '../../lib/dashboard/portfolioStructure';
import { billions } from '../../lib/dashboard/departmentOverview';
import { resultOverview } from '../../lib/businessResult/resultOverview';
import { reportCenterTabPath } from '../../lib/routes';
import { DashboardPortfolioStructure } from '../dashboard/DashboardPortfolioStructure';
import { AlertSummary, FlowSummary, OfficerRanking } from '../dashboard/DepartmentOverviewPanels';
import { DepartmentCards, ResultDatePicker } from '../reports/BusinessResultChanges';
import { WorkspaceExport } from '../reports/WorkspaceExport';
import { Button } from '../ui/Button';
import { LoadingState } from '../ui/FeedbackStates';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';

export function DepartmentDashboardView() {
  const { role } = useAuth();
  const leader = useLeaderReports(true);
  const data = useDepartmentDashboard(leader.reports);
  const business = useBusinessResultSheet();
  const alerts = useDepartmentAlerts();
  const [cutoff, setCutoff] = useState('');
  const sheet = business.savedSheet;
  const view = sheet ? resultOverview(sheet, cutoff) : null;
  const flows = leader.reports?.disbursement;
  const portfolio = portfolioFromReports(data.debt, flows?.data);
  const reloading = data.loading || leader.loading || business.loading;
  const reload = () => {
    data.reload();
    void leader.reload();
    void business.reload();
    alerts.reload();
  };

  return (
    <div data-workspace-page className="min-w-0 bg-panel pb-6">
      <WorkspacePageHeader title="Tổng quan phòng" icon={TrendingUp} actions={<div className="flex flex-wrap items-center gap-3">
        {view && <ResultDatePicker view={view} onDate={date => setCutoff(date === view.dates.at(-1)?.date ? '' : date)} />}
        <Button variant="secondary" size="sm" onClick={reload} disabled={reloading}
          leftIcon={<RefreshCw size={14} className={reloading ? 'animate-spin' : ''} aria-hidden="true" />}>
          Làm mới
        </Button>
      </div>} />
      <div className="grid min-w-0 grid-cols-1 gap-4 p-4">
        {business.error ? <p role="alert" className="text-neg">{business.error}</p> :
          view && sheet && view.metrics.length ? <>
            <WorkspaceExport id="kqkd" source={{ sheet, period: view.date }}>{null}</WorkspaceExport>
            <DepartmentCards view={view} />
          </> : business.loading ? <LoadingState /> : <p className="text-sm text-ink-muted">Chưa có số liệu kinh doanh.</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FlowSummary data={flows?.data} loading={leader.loading} error={flows?.error ?? ''} />
          <AlertSummary state={alerts} canTrack={can(role, 'report.editAll')} />
        </div>
        <DashboardPortfolioStructure department cardBg="bg-panel" formatMoney={billions}
          detailPath={reportCenterTabPath('debt')} {...portfolio} />
        <OfficerRanking data={data.officerDebt} period={data.officerPeriod} loading={data.loading || leader.loading}
          error={data.error || (!data.officerDebt && flows?.error) || ''} />
      </div>
    </div>
  );
}
