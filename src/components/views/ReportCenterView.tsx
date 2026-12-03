import { useState } from 'react';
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

type ReportTab = 'alerts' | 'portfolio' | 'summary' | 'debt' | 'disbursement' | 'kqkd';

const TABS: WorkspaceTab<ReportTab>[] = [
  { id: 'alerts', label: 'Theo dõi đến hạn' },
  { id: 'portfolio', label: 'Danh mục đang vay' },
  { id: 'summary', label: 'Danh mục & tổng hợp' },
  { id: 'debt', label: 'Báo cáo nợ' },
  { id: 'disbursement', label: 'Thu nợ giải ngân' },
  { id: 'kqkd', label: 'Kết quả kinh doanh' },
];

/** Tab KQKD tự nạp dữ liệu khi mở lần đầu, rồi giữ nguyên để không mất phần đang sửa khi đổi tab. */
function BusinessResultTab() {
  const ctrl = useBusinessResultSheet();
  return <BusinessResultWorkspace ctrl={ctrl} />;
}

export function ReportCenterView() {
  // Tab đang mở nằm trên URL (?tab=debt) để dashboard mở thẳng đúng báo cáo
  const [params, setParams] = useSearchParams();
  const fromUrl = TABS.find(t => t.id === params.get('tab'))?.id ?? 'alerts';
  const [tab, setTab] = useState<ReportTab>(fromUrl);
  const [kqkdOpened, setKqkdOpened] = useState(fromUrl === 'kqkd');
  const selectTab = (next: ReportTab) => {
    setTab(next);
    if (next === 'kqkd') setKqkdOpened(true);
    setParams(next === 'alerts' ? {} : { tab: next }, { replace: true });
  };
  const alerts = useAlertReports();
  const summary = useReportCenterController();
  const portfolio = useLoanPortfolio(alerts);
  const debt = useDebtReport();
  const disbursement = useDisbursementReport();
  return (
    <div data-workspace-page className="text-xs min-w-0 bg-panel font-app pb-8">
      <WorkspacePageHeader title="Trung tâm báo cáo" icon={BarChart3} />
      <WorkspaceTabs tabs={TABS} active={tab} onSelect={selectTab} label="Nhóm báo cáo" idPrefix="report" />
      {tab !== 'kqkd' && (
        <div role="tabpanel" id={`report-panel-${tab}`} aria-labelledby={`report-tab-${tab}`}>
          {tab === 'alerts' && <AlertReportWorkspace ctrl={alerts} />}
          {tab === 'portfolio' && <LoanPortfolioWorkspace ctrl={portfolio} />}
          {tab === 'summary' && <ReportSummaryWorkspace ctrl={summary} />}
          {tab === 'debt' && <DebtReportWorkspace ctrl={debt} />}
          {tab === 'disbursement' && <DisbursementReportWorkspace ctrl={disbursement} />}
        </div>
      )}
      {kqkdOpened && (
        <div role="tabpanel" id="report-panel-kqkd" aria-labelledby="report-tab-kqkd" hidden={tab !== 'kqkd'}>
          <BusinessResultTab />
        </div>
      )}
    </div>
  );
}
