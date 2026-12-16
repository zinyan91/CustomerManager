import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { RefreshCw, TrendingUp } from 'lucide-react';
import { useBusinessResultSheet } from '../../hooks/useBusinessResultSheet';
import { useDepartmentAlerts } from '../../hooks/useDepartmentAlerts';
import { useDepartmentDashboard } from '../../hooks/useDepartmentDashboard';
import { useLeaderReports } from '../../hooks/useLeaderReports';
import { useOptionalModules } from '../../context/ModulesContext';
import { canOpenPath } from '../../lib/modules';
import { depositBalanceFromKqkd, portfolioFromReports } from '../../lib/dashboard/portfolioStructure';
import { DashboardPortfolioStructure } from '../dashboard/DashboardPortfolioStructure';
import { DashboardBusinessResultPanel, DashboardLeaderReports } from '../dashboard/DashboardLeaderReports';
import { DepartmentAlertPanels } from '../dashboard/DepartmentAlertPanels';
import { DepartmentOfficerDebtPanel } from '../dashboard/DepartmentOfficerDebtPanel';
import { DepartmentSummaryKpis } from '../dashboard/DepartmentSummaryKpis';
import { reportCenterTabPath } from '../../lib/routes';
import { Button } from '../ui/Button';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';

const money = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function DepartmentDashboardView() {
  const leader = useLeaderReports(true);
  const data = useDepartmentDashboard(leader.reports);
  const businessResult = useBusinessResultSheet();
  const alertsState = useDepartmentAlerts();
  const modules = useOptionalModules();
  const alertSectionRef = useRef<HTMLDivElement>(null);
  const [focusOverdueSignal, setFocusOverdueSignal] = useState(0);

  const disbursement = leader.reports?.disbursement.data;
  const portfolio = portfolioFromReports(data.debt, disbursement);
  const depositBalance = depositBalanceFromKqkd(businessResult.savedSheet);
  const reportPath = reportCenterTabPath('debt');
  const showReportLink = modules ? canOpenPath(modules.allowed, reportPath, modules.disabledFeatures) : true;
  const reloading = data.loading || leader.loading || businessResult.loading;

  const reload = () => {
    data.reload();
    void leader.reload();
    void businessResult.reload();
    alertsState.reload();
  };

  const handleOverdueClick = () => {
    setFocusOverdueSignal(s => s + 1);
    alertSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div data-workspace-page className="min-w-0 bg-panel pb-6">
      <WorkspacePageHeader
        title="Tổng quan phòng"
        icon={TrendingUp}
        actions={(
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={reload}
              disabled={reloading}
              leftIcon={<RefreshCw size={14} className={reloading ? 'animate-spin' : ''} aria-hidden="true" />}
            >
              Làm mới
            </Button>
            {showReportLink && (
              <Link to={reportPath} className="text-sm font-semibold text-accent hover:underline">
                Mở Trung tâm báo cáo
              </Link>
            )}
          </>
        )}
      />
      <div className="grid min-w-0 gap-4 px-4 py-4">
        <DepartmentSummaryKpis
          officerDebt={data.officerDebt}
          debtPeriod={data.officerPeriod}
          depositBalance={depositBalance}
          disbursement={disbursement}
          alertsState={alertsState}
          formatMoney={money.format}
          onOverdueClick={handleOverdueClick}
        />
        <DashboardBusinessResultPanel ctrl={businessResult} chart showReportLink={showReportLink} />
        <div ref={alertSectionRef} className="min-w-0">
          <DepartmentAlertPanels
            showReportLink={showReportLink}
            alertsData={alertsState}
            focusOverdueSignal={focusOverdueSignal}
          />
        </div>
        <DepartmentOfficerDebtPanel
          data={data.officerDebt}
          period={data.officerPeriod}
          loading={data.loading || leader.loading}
          error={data.error || leader.reports?.disbursement.error || ''}
          formatMoney={money.format}
        />
        <DashboardPortfolioStructure
          cardBg="bg-panel"
          formatMoney={money.format}
          department={{
            methodPeriod: portfolio.methodPeriod,
            groupPeriod: data.debt?.period,
          }}
          {...portfolio}
        />
        <DashboardLeaderReports
          department
          showReportLink={showReportLink}
          reports={leader.reports}
          loading={leader.loading}
          onReload={leader.reload}
        />
      </div>
    </div>
  );
}
