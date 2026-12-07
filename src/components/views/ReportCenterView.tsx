import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BarChart3 } from 'lucide-react';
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

const LoanTrackingWorkspace = lazy(() => import('../reports/LoanTrackingWorkspace').then(module => ({ default: module.LoanTrackingWorkspace })));

type ReportTab = 'alerts' | 'portfolio' | 'summary' | 'debt' | 'disbursement' | 'kqkd' | 'loan-tracking';

type MainTab = Exclude<ReportTab, 'portfolio' | 'summary'>;

const TABS: WorkspaceTab<MainTab>[] = [
  { id: 'kqkd', label: 'Báo cáo nhanh kinh doanh' },
  { id: 'debt', label: 'Báo cáo nợ' },
  { id: 'disbursement', label: 'Thu nợ giải ngân' },
  { id: 'loan-tracking', label: 'Theo dõi khoản vay và lãi suất' },
  { id: 'alerts', label: 'Theo dõi đến hạn' },
];

/** Tab KQKD tự nạp dữ liệu khi mở lần đầu, rồi giữ nguyên để không mất phần đang sửa khi đổi tab. */
function BusinessResultTab() {
  const ctrl = useBusinessResultSheet();
  return <BusinessResultWorkspace ctrl={ctrl} />;
}

export function ReportCenterView({ contextual = false }: { contextual?: boolean }) {
  const { role } = useAuth();
  const tabs = can(role, 'report.editAll') ? TABS : TABS.filter(item => item.id !== 'loan-tracking');
  const [params, setParams] = useSearchParams();
  const [current, setCurrent] = useState<ReportTab>('kqkd');
  const requested = params.get('tab');
  const tab = contextual ? current : requested === 'portfolio' || requested === 'summary'
    ? requested : tabs.find(t => t.id === requested)?.id ?? 'kqkd';
  const activeTab = tab === 'summary' || tab === 'portfolio' ? 'debt' : tab;
  const idPrefix = contextual ? 'report-dialog' : 'report';
  const [kqkdOpened, setKqkdOpened] = useState(tab === 'kqkd');
  const selectTab = (next: ReportTab) => {
    if (next === 'kqkd') setKqkdOpened(true);
    if (contextual) setCurrent(next);
    else setParams({ tab: next }, { replace: true });
  };
  const requestedAlert = contextual ? null : params.get('alert');
  const alerts = useAlertReports(requestedAlert === 'credit' || requestedAlert === 'kunn' || requestedAlert === 'collateral' ? requestedAlert : 'due');
  const summary = useReportCenterController();
  const portfolio = useLoanPortfolio(alerts);
  const debt = useDebtReport();
  const disbursement = useDisbursementReport();
  return (
    <div data-workspace-page className="text-xs min-w-0 bg-panel font-app pb-8">
      {!contextual && <WorkspacePageHeader title="Trung tâm báo cáo" icon={BarChart3} />}
      <WorkspaceTabs tabs={tabs} active={activeTab} onSelect={selectTab} label="Nhóm báo cáo" idPrefix={idPrefix} />
      {tab !== 'kqkd' && (
        <div role="tabpanel" id={`${idPrefix}-panel-${activeTab}`} aria-labelledby={`${idPrefix}-tab-${activeTab}`}>
          {activeTab === 'debt' && <div className="flex flex-wrap gap-2 border-b border-line px-4 py-2">
            {([{ id: 'debt', label: 'Báo cáo nợ' }, { id: 'portfolio', label: 'Danh mục đang vay' },
              { id: 'summary', label: 'Danh mục & tổng hợp' }] as const).map(item =>
              <button key={item.id} type="button" aria-pressed={tab === item.id}
                className="rounded-md border border-line px-3 py-1.5 aria-pressed:bg-accent-soft aria-pressed:text-accent"
                onClick={() => selectTab(item.id)}>{item.label}</button>)}
          </div>}
          {tab === 'alerts' && <AlertReportWorkspace ctrl={alerts} />}
          {tab === 'portfolio' && <LoanPortfolioWorkspace ctrl={portfolio} />}
          {tab === 'summary' && <ReportSummaryWorkspace ctrl={summary} />}
          {tab === 'debt' && <DebtReportWorkspace ctrl={debt} requestedPeriod={contextual ? null : params.get('period')} />}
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
  );
}
