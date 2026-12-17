import { IncomeWorkspace } from '../reports/IncomeWorkspace';
import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BarChart3, FileSpreadsheet } from 'lucide-react';
import { useAlertReports } from '../../hooks/useAlertReports';
import { useReportCenterController } from '../../hooks/useReportCenterController';
import { reportIcons } from '../reports/reportIcons';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';
import { reportTabs, selectedReport, type ReportTab } from '../../lib/reportTabs';
import { WorkspaceTabs } from '../ui/WorkspaceTabs';
import { AlertReportWorkspace } from '../reports/AlertReportWorkspace';
import { ReportSummaryWorkspace } from '../reports/ReportSummaryWorkspace';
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/Dialog';
import { Button } from '../ui/Button';

const DepositReportWorkspace = lazy(() => import('../reports/DepositReportWorkspace'));
const LoanTrackingWorkspace = lazy(() => import('../reports/LoanTrackingWorkspace').then(module => ({ default: module.LoanTrackingWorkspace })));

/** Tab KQKD tự nạp dữ liệu khi mở lần đầu, rồi giữ nguyên để không mất phần đang sửa khi đổi tab. */
function BusinessResultTab({ actionsHost }: { actionsHost: HTMLDivElement | null }) {
  const ctrl = useBusinessResultSheet();
  return <BusinessResultWorkspace ctrl={ctrl} actionsHost={actionsHost} />;
}

export function ReportCenterView({ sidebar = false }: { sidebar?: boolean }) {
  const { role } = useAuth();
  const tracking = can(role, 'report.editAll');
  const tabs = tracking ? reportTabs : reportTabs.filter(item => item.id !== 'loan-tracking');
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = selectedReport(requested, tracking);
  const title = sidebar ? reportTabs.find(item => item.id === tab)!.label : 'Trung tâm báo cáo';
  const summaryOpen = requested === 'summary' || params.get('summary') === '1';
  const idPrefix = 'report';
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null);
  const [kqkdOpened, setKqkdOpened] = useState(tab === 'kqkd');
  if (tab === 'kqkd' && !kqkdOpened) setKqkdOpened(true);
  const selectTab = (next: ReportTab) => {
    setParams({ tab: next }, { replace: true });
  };
  const toggleSummary = (open: boolean) => {
    const next = new URLSearchParams(params);
    if (open) next.set('summary', '1');
    else {
      next.delete('summary');
      if (requested === 'summary') next.set('tab', 'debt');
    }
    setParams(next, { replace: true });
  };
  const requestedAlert = params.get('alert');
  const alerts = useAlertReports(
    requestedAlert === 'credit' || requestedAlert === 'kunn' || requestedAlert === 'collateral' ? requestedAlert : 'due',
    (tab === 'alerts' || tab === 'debt') && can(role, 'department.dashboard'),
  );
  const summary = useReportCenterController();
  const portfolio = useLoanPortfolio(alerts);
  const debt = useDebtReport(alerts);
  const disbursement = useDisbursementReport();
  return (
    <Dialog open={summaryOpen} onOpenChange={toggleSummary}>
      <div data-workspace-page className="report-center text-xs min-w-0 bg-panel font-app pb-8">
        <WorkspacePageHeader title={title} icon={sidebar ? reportIcons[tab] : BarChart3} actions={
          tab === 'kqkd' ? <div ref={setActionsHost} className="min-w-0 max-sm:px-1" /> : (
          <DialogTrigger asChild>
            <Button variant="secondary" leftIcon={<FileSpreadsheet className="size-4" aria-hidden="true" />}>
              Xuất Excel tổng hợp
            </Button>
          </DialogTrigger>
          )
        } />
        {!sidebar && <WorkspaceTabs tabs={tabs} active={tab} onSelect={selectTab} label="Nhóm báo cáo" idPrefix={idPrefix} />}
        {tab !== 'kqkd' && (
          <div role={sidebar ? undefined : 'tabpanel'} id={`${idPrefix}-panel-${tab}`} aria-labelledby={sidebar ? undefined : `${idPrefix}-tab-${tab}`}>
            {tab === 'huy-dong' && <Suspense fallback={<LoadingState />}><DepositReportWorkspace /></Suspense>}
            {tab === 'thu-chi' && <IncomeWorkspace />}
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
      <DialogContent size="md" aria-describedby={undefined} className="max-h-[90dvh] overflow-hidden max-sm:max-w-[calc(100%_-_1rem)]">
        <DialogHeader className="pr-12"><DialogTitle>Chọn báo cáo xuất Excel</DialogTitle></DialogHeader>
        <div className="min-h-0 overflow-auto overscroll-contain"><ReportSummaryWorkspace ctrl={summary} /></div>
      </DialogContent>
    </Dialog>
  );
}
