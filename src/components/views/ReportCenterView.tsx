import { IncomeWorkspace } from '../reports/IncomeWorkspace';
import { lazy, Suspense, useContext, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BarChart3 } from 'lucide-react';
import { useAlertReports } from '../../hooks/useAlertReports';
import { ExportContext } from '../../context/ReportExportContext';
import type { CurrentExport } from '../../lib/reports/exportReport';
import { reportIcons } from '../reports/reportIcons';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';
import { reportTabs, selectedReport, type ReportTab } from '../../lib/reportTabs';
import { WorkspaceTabs } from '../ui/WorkspaceTabs';
import { AlertReportWorkspace } from '../reports/AlertReportWorkspace';
import { ReportExportDialog } from '../reports/ReportExportDialog';
import { BusinessResultWorkspace } from '../reports/BusinessResultWorkspace';
import { useBusinessResultSheet } from '../../hooks/useBusinessResultSheet';
import { useLoanPortfolio } from '../../hooks/useLoanPortfolio';
import { LoanPortfolioWorkspace } from '../reports/LoanPortfolioWorkspace';
import { useDebtReport } from '../../hooks/useDebtReport';
import { DebtReportWorkspace } from '../reports/DebtReportWorkspace';
import { useDisbursementReport } from '../../hooks/useDisbursementReport';
import { DisbursementReportWorkspace } from '../reports/DisbursementReportWorkspace';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../lib/permissions';
import { LoadingState } from '../ui/FeedbackStates';

const DepositReportWorkspace = lazy(() => import('../reports/DepositReportWorkspace'));
const LoanTrackingWorkspace = lazy(() => import('../reports/LoanTrackingWorkspace').then(module => ({ default: module.LoanTrackingWorkspace })));

/** Tab KQKD tự nạp dữ liệu khi mở lần đầu, rồi giữ nguyên để không mất phần đang sửa khi đổi tab. */
function BusinessResultTab({ actionsHost }: { actionsHost: HTMLDivElement | null }) {
  const ctrl = useBusinessResultSheet();
  const [params] = useSearchParams();
  return <BusinessResultWorkspace ctrl={ctrl} initialMetric={params.get('metric') ?? ''} initialDate={params.get('cutoff') ?? ''} actionsHost={actionsHost} />;
}

export function ReportCenterView({ sidebar = false }: { sidebar?: boolean }) {
  const { role } = useAuth();
  const tracking = can(role, 'report.editAll');
  const tabs = tracking ? reportTabs : reportTabs.filter(item => item.id !== 'loan-tracking');
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = selectedReport(requested, tracking);
  const title = sidebar ? reportTabs.find(item => item.id === tab)!.label : 'Trung tâm báo cáo';
  const idPrefix = 'report';
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null);
  const [kqkdOpened, setKqkdOpened] = useState(tab === 'kqkd');
  if (tab === 'kqkd' && !kqkdOpened) setKqkdOpened(true);
  const selectTab = (next: ReportTab) => {
    setParams({ tab: next }, { replace: true });
  };
  const requestedAlert = params.get('alert');
  const alerts = useAlertReports(
    requestedAlert === 'credit' || requestedAlert === 'kunn' || requestedAlert === 'collateral' ? requestedAlert : 'due',
    (tab === 'alerts' || tab === 'debt') && can(role, 'department.dashboard'),
    tab === 'portfolio' && tracking,
  );
  const shared = useContext(ExportContext);
  const [registry] = useState(() => new Map<string, CurrentExport>());
  const portfolio = useLoanPortfolio(alerts);
  const debt = useDebtReport(alerts);
  const disbursement = useDisbursementReport();
  return (
    <ExportContext.Provider value={shared ?? registry}>
      <div data-workspace-page className="report-center text-xs min-w-0 bg-panel font-app pb-8">
        <WorkspacePageHeader title={title} icon={sidebar ? reportIcons[tab] : BarChart3} actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
          {tab === 'kqkd' && <div ref={setActionsHost} className="min-w-0 max-sm:px-1" />}
          {!shared && <ReportExportDialog tracking={tracking} debt={debt.reports.map(r => r.period)}
            disbursement={disbursement.reports.map(r => r.period)} />}
          </div>
        } />
        {!sidebar && <WorkspaceTabs tabs={tabs} active={tab} onSelect={selectTab} label="Nhóm báo cáo" idPrefix={idPrefix} />}
        {tab !== 'kqkd' && (
          <div role={sidebar ? undefined : 'tabpanel'} id={`${idPrefix}-panel-${tab}`} aria-labelledby={sidebar ? undefined : `${idPrefix}-tab-${tab}`}>
            {tab === 'huy-dong' && <Suspense fallback={<LoadingState />}><DepositReportWorkspace /></Suspense>}
            {tab === 'thu-chi' && <IncomeWorkspace initialCharts={params.get('view') === 'chart'} />}
            {tab === 'alerts' && <AlertReportWorkspace ctrl={alerts} />}
            {tab === 'portfolio' && <LoanPortfolioWorkspace ctrl={portfolio} />}
            {tab === 'debt' && <DebtReportWorkspace ctrl={debt} requestedPeriod={params.get('period')} />}
            {tab === 'disbursement' && <DisbursementReportWorkspace ctrl={disbursement} />}
            {tab === 'loan-tracking' && <Suspense fallback={<LoadingState />}><LoanTrackingWorkspace /></Suspense>}
          </div>
        )}
        {(kqkdOpened || tab === 'kqkd') && (
          <div role={sidebar ? undefined : 'tabpanel'} id={`${idPrefix}-panel-kqkd`} aria-labelledby={sidebar ? undefined : `${idPrefix}-tab-kqkd`} hidden={tab !== 'kqkd'}>
            <BusinessResultTab actionsHost={actionsHost} />
          </div>
        )}
      </div>
    </ExportContext.Provider>
  );
}
