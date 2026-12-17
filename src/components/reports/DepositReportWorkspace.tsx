import { useDepositReport } from '../../hooks/useDepositReport';
import { todayIso } from '../../lib/utils';
import { SavingsPortfolioWorkspace } from '../savingsPledge/SavingsPortfolioWorkspace';
import { LoadingState } from '../ui/FeedbackStates';

export default function DepositReportWorkspace() {
  const report = useDepositReport();
  if (report.error) return <p role="alert" className="px-4 py-3 text-neg">{report.error}</p>;
  if (report.loading) return <LoadingState />;
  return <>
    {report.comparisonError && <p role="alert" className="px-4 py-3 text-neg">{report.comparisonError}</p>}
    <SavingsPortfolioWorkspace previousPeriod={report.previousPeriod} rows={report.rows} customers={report.customers}
    period={report.period} today={todayIso()} selectedId={null} maturityCards />
  </>;
}
