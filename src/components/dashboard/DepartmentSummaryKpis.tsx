import { AlertCircle, ArrowUpRight, DollarSign, Landmark } from 'lucide-react';
import type { DepartmentAlertsState } from '../../hooks/useDepartmentAlerts';
import type { DepartmentOfficerDebt } from '../../lib/dashboard/departmentMetrics';
import type { DisbursementHighlight } from '../../lib/dashboard/leaderReports';
import { fmtDate } from '../../lib/utils';
import { KpiCard } from '../ui/KpiCard';

interface DepartmentSummaryKpisProps {
  officerDebt: DepartmentOfficerDebt | null;
  debtPeriod?: string;
  depositBalance: number | null;
  disbursement?: DisbursementHighlight | null;
  alertsState: Pick<DepartmentAlertsState, 'alerts' | 'rate'>;
  formatMoney: (amount: number) => string;
  onOverdueClick?: () => void;
}

export function DepartmentSummaryKpis({
  officerDebt,
  debtPeriod,
  depositBalance,
  disbursement,
  alertsState,
  formatMoney,
  onOverdueClick,
}: DepartmentSummaryKpisProps) {
  const alertLoaded = Boolean(alertsState.alerts) || alertsState.rate !== undefined;
  const allAlertRows = [
    ...(alertsState.rate?.rows ?? []),
    ...(alertsState.alerts?.kunn ?? []),
    ...(alertsState.alerts?.credit ?? []),
    ...(alertsState.alerts?.collateral ?? []),
  ];
  const overdueTotal = allAlertRows.filter(row => row.daysLeft < 0).length;
  const upcomingTotal = allAlertRows.length - overdueTotal;

  return (
    <div
      role="group"
      aria-label="Chỉ số tổng quan phòng"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <KpiCard
        hue="accent"
        icon={DollarSign}
        label="Tổng dư nợ phòng"
        value={officerDebt ? formatMoney(officerDebt.totals.total) : '—'}
        subtext={debtPeriod ? `Kỳ ${fmtDate(debtPeriod)}` : undefined}
      />
      <KpiCard
        hue="collateral"
        icon={Landmark}
        label="Huy động"
        value={depositBalance !== null ? formatMoney(depositBalance) : '—'}
      />
      <KpiCard
        hue="pos"
        icon={ArrowUpRight}
        label="Giải ngân trong kỳ"
        value={disbursement ? formatMoney(disbursement.totals.disbursed) : '—'}
        subtext={disbursement ? (
          <>
            Thu nợ:{' '}
            <span className="font-semibold tabular-nums text-warn">
              {formatMoney(disbursement.totals.collected)}
            </span>
          </>
        ) : undefined}
      />
      <KpiCard
        hue={overdueTotal > 0 ? 'neg' : 'pos'}
        icon={AlertCircle}
        label="Cảnh báo quá hạn"
        value={alertLoaded ? overdueTotal : '—'}
        subtext={alertLoaded ? `Sắp đến hạn: ${upcomingTotal}` : undefined}
        onClick={onOverdueClick}
      />
    </div>
  );
}
