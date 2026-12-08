import { Link } from 'react-router';
import { TrendingUp } from 'lucide-react';
import { useBusinessResultSheet } from '../../hooks/useBusinessResultSheet';
import { useDepartmentDashboard } from '../../hooks/useDepartmentDashboard';
import { useLeaderReports } from '../../hooks/useLeaderReports';
import { useOptionalModules } from '../../context/ModulesContext';
import { canOpenPath } from '../../lib/modules';
import { depositBalanceFromKqkd, portfolioFromReports } from '../../lib/dashboard/portfolioStructure';
import { DashboardPortfolioStructure } from '../dashboard/DashboardPortfolioStructure';
import { DashboardBusinessResultPanel, DashboardLeaderReports } from '../dashboard/DashboardLeaderReports';
import { DepartmentAlertPanels } from '../dashboard/DepartmentAlertPanels';
import { DepartmentOfficerDebtPanel } from '../dashboard/DepartmentOfficerDebtPanel';
import { reportCenterTabPath } from '../../lib/routes';
import { WorkspacePageHeader } from '../ui/WorkspacePageHeader';

const money = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function DepartmentDashboardView() {
  const leader = useLeaderReports(true);
  const data = useDepartmentDashboard(leader.reports);
  const businessResult = useBusinessResultSheet();
  const modules = useOptionalModules();
  const disbursement = leader.reports?.disbursement.data;
  const reportPath = reportCenterTabPath('debt');
  const showReportLink = modules ? canOpenPath(modules.allowed, reportPath, modules.disabledFeatures) : true;
  const reload = () => {
    data.reload();
    void leader.reload();
  };

  return (
    <div data-workspace-page className="min-w-0 bg-panel pb-6">
      <WorkspacePageHeader title="Tổng quan phòng" icon={TrendingUp} actions={showReportLink &&
        <Link to={reportPath} className="text-sm font-semibold text-accent hover:underline">
          Mở Trung tâm báo cáo
        </Link>
      } />
      <div className="grid min-w-0 gap-4 px-4 py-4">
        <DashboardBusinessResultPanel ctrl={businessResult} chart showReportLink={showReportLink} />
        <DepartmentAlertPanels showReportLink={showReportLink} />
        <DepartmentOfficerDebtPanel data={data.officerDebt} period={data.debt?.period} loading={data.loading || leader.loading}
          error={data.error || leader.reports?.disbursement.error || ''} onReload={reload}
          formatMoney={money.format} />
        <DashboardPortfolioStructure cardBg="bg-panel" formatMoney={money.format}
          department={{
            depositBalance: depositBalanceFromKqkd(businessResult.savedSheet),
            methodPeriod: disbursement?.period,
            groupPeriod: data.debt?.period,
          }}
          {...portfolioFromReports(data.debt, disbursement)} />
        <DashboardLeaderReports department showReportLink={showReportLink}
          reports={leader.reports} loading={leader.loading} onReload={leader.reload} />
      </div>
    </div>
  );
}
