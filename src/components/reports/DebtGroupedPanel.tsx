import type { DebtReportController } from '../../hooks/useDebtReport';
import { GROUPED_DEBT_FILTER_LABELS, type GroupedDebtFilter } from '../../lib/debtReport/groupedDebt';
import { periodLabel } from '../../lib/debtReport/transitions';
import { DebtTableView } from './DebtTableView';
import { DebtFilterBar } from './DebtFilterBar';

interface Props {
  ctrl: DebtReportController;
}

/** Toàn bộ khách hàng nợ nhóm 2–5 của kỳ đang xem: tổng hợp theo nhóm và danh sách chi tiết. */
export function DebtGroupedPanel({ ctrl }: Props) {
  const { current, previous, groupedSummary: s, groupedSummaryTable, groupedTable } = ctrl;
  if (!current || !s || !groupedSummaryTable) return null;
  const label = periodLabel(current.period);
  const prev = previous ? periodLabel(previous.period) : null;
  const counts: Record<GroupedDebtFilter, number> = {
    all: s.total.count, bad: s.bad.count, existing: s.total.existing, new: s.total.fresh, cic: s.total.cic,
  };
  const filters = (Object.keys(GROUPED_DEBT_FILTER_LABELS) as GroupedDebtFilter[])
    .filter(f => prev !== null || (f !== 'existing' && f !== 'new'));

  return (
    <div className="divide-y divide-line">
      <div className="[&_th]:whitespace-nowrap! [&_th_span]:max-w-none! [&_th_span]:whitespace-nowrap! [&_td]:py-1.5! [&_th]:py-2! [&_td:first-child]:min-w-28! [&_th:first-child]:min-w-28!">
        <DebtTableView pageScroll table={groupedSummaryTable} label={`Tổng hợp nợ nhóm ${label}`} emptyText="Kỳ này không có khách hàng nợ nhóm 2–5." />
      </div>
      <div data-workspace-panel className="flex flex-wrap items-center gap-3 px-4 py-2 bg-panel">
        <DebtFilterBar label="Lọc khách hàng nợ nhóm" active={ctrl.groupedFilter} onSelect={ctrl.setGroupedFilter}
          options={filters.map(id => ({
            id, label: GROUPED_DEBT_FILTER_LABELS[id], count: counts[id],
            tone: id === 'bad' ? 'bg-neg-soft text-neg' : undefined,
          }))}
        />
      </div>
      <DebtTableView pageScroll table={groupedTable} label={`Khách hàng nợ nhóm 2–5 ${label}`} emptyText="Không có khách hàng nào ở mục này." />
    </div>
  );
}
