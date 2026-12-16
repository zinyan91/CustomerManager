import { IncomeWorkspace } from '../reports/IncomeWorkspace';
import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BarChart3, FileSpreadsheet } from 'lucide-react';
import { useAlertReports } from '../../hooks/useAlertReports';
import { useReportCenterController } from '../../hooks/useReportCenterController';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';
import { WorkspaceTabs, type WorkspaceTab } from '../ui/WorkspaceTabs';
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

const LoanTrackingWorkspace = lazy(() => import('../reports/LoanTrackingWorkspace').then(module => ({ default: module.LoanTrackingWorkspace })));

type ReportTab = 'alerts' | 'portfolio' | 'debt' | 'disbursement' | 'kqkd' | 'thu-chi' | 'loan-tracking';

const TABS: WorkspaceTab<ReportTab>[] = [
  { id: 'kqkd', label: 'Báo cáo nhanh kinh doanh', tone: 'accent' },
  { id: 'thu-chi', label: 'Thu nhập và chi phí', tone: 'pos' },
  { id: 'debt', label: 'Báo cáo nợ', tone: 'neg' },
  { id: 'portfolio', label: 'Danh mục đang vay', tone: 'cust' },
  { id: 'disbursement', label: 'Thu nợ giải ngân', tone: 'pos' },
  { id: 'loan-tracking', label: 'Theo dõi khoản vay và lãi suất', tone: 'collateral' },
  { id: 'alerts', label: 'Theo dõi đến hạn', tone: 'warn' },
];

/** Tab KQKD tự nạp dữ liệu khi mở lần đầu, rồi giữ nguyên để không mất phần đang sửa khi đổi tab. */
function BusinessResultTab() {
  const ctrl = useBusinessResultSheet();
  return <BusinessResultWorkspace ctrl={ctrl} />;
}

export function ReportCenterView() {
  const { role } = useAuth();
  const tabs = can(role, 'report.editAll') ? TABS : TABS.filter(item => item.id !== 'loan-tracking');
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = requested === 'summary' ? 'debt'
    : tabs.find(t => t.id === requested)?.id ?? 'kqkd';
  const summaryOpen = requested === 'summary' || params.get('summary') === '1';
  const idPrefix = 'report';
  const [kqkdOpened, setKqkdOpened] = useState(tab === 'kqkd');
  const selectTab = (next: ReportTab) => {
    if (next === 'kqkd') setKqkdOpened(true);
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
    tab === 'alerts' && can(role, 'department.dashboard'),
  );
  const summary = useReportCenterController();
  const portfolio = useLoanPortfolio(alerts);
  const debt = useDebtReport();
  const disbursement = useDisbursementReport();
  return (
    <Dialog open={summaryOpen} onOpenChange={toggleSummary}>
      <div data-workspace-page className="text-xs min-w-0 bg-panel font-app pb-8">
        <WorkspacePageHeader title="Trung tâm báo cáo" icon={BarChart3} actions={
          <DialogTrigger asChild>
            <Button variant="secondary" leftIcon={<FileSpreadsheet className="size-4" aria-hidden="true" />}>
              Xuất Excel tổng hợp
            </Button>
          </DialogTrigger>
        } />
        <WorkspaceTabs tabs={tabs} active={tab} onSelect={selectTab} label="Nhóm báo cáo" idPrefix={idPrefix} />
        {tab !== 'kqkd' && (
          <div role="tabpanel" id={`${idPrefix}-panel-${tab}`} aria-labelledby={`${idPrefix}-tab-${tab}`}>
            {tab === 'thu-chi' && <IncomeWorkspace />}
            {tab === 'alerts' && <AlertReportWorkspace ctrl={alerts} />}
            {tab === 'portfolio' && <LoanPortfolioWorkspace ctrl={portfolio} />}
            {tab === 'debt' && <DebtReportWorkspace ctrl={debt} requestedPeriod={params.get('period')} />}
            {tab === 'disbursement' && <DisbursementReportWorkspace ctrl={disbursement} />}
            {tab === 'loan-tracking' && <Suspense fallback={<LoadingState />}><LoanTrackingWorkspace /></Suspense>}
          </div>
        )}
        {(kqkdOpened || tab === 'kqkd') && (
          <div role="tabpanel" id={`${idPrefix}-panel-kqkd`} aria-labelledby={`${idPrefix}-tab-kqkd`} hidden={tab !== 'kqkd'}>
            <BusinessResultTab />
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
