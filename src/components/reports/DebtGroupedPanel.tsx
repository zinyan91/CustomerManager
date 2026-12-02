import type { DebtReportController } from '../../hooks/useDebtReport';
import { GROUPED_DEBT_FILTER_LABELS, type GroupedDebtFilter } from '../../lib/debtReport/groupedDebt';
import { periodLabel } from '../../lib/debtReport/transitions';
import { KpiCard } from '../ui/KpiCard';
import { DebtTableView } from './DebtTableView';
import { segmentClass } from './segmentClass';

interface Props {
  ctrl: DebtReportController;
}

/** Toàn bộ khách hàng nợ nhóm 2–5 của kỳ đang xem: tổng hợp theo nhóm và danh sách chi tiết. */
export function DebtGroupedPanel({ ctrl }: Props) {
  const { current, previous, groupedSummary: s, groupedSummaryTable, groupedTable } = ctrl;
  if (!current || !s || !groupedSummaryTable) return null;
  const label = periodLabel(current.period);
  const prev = previous ? periodLabel(previous.period) : null;
  const filters = (Object.keys(GROUPED_DEBT_FILTER_LABELS) as GroupedDebtFilter[])
    .filter(f => prev !== null || (f !== 'existing' && f !== 'new'));

  return (
    <div className="divide-y divide-line">
      <div className={`grid gap-3 p-4 grid-cols-2 bg-surface ${prev ? 'lg:grid-cols-5' : 'lg:grid-cols-3'}`}>
        <KpiCard
          hue="warn"
          label="Nợ nhóm 2–5"
          value={`${s.total.count} KH`}
          onClick={() => ctrl.setGroupedFilter('all')}
        />
        <KpiCard
          hue="neg"
          label="Nợ xấu (nhóm 3–5)"
          value={`${s.bad.count} KH`}
          onClick={() => ctrl.setGroupedFilter('bad')}
        />
        {prev && (
          <>
            <KpiCard
              hue="debt"
              label="Hiện hữu"
              value={`${s.total.existing} KH`}
              onClick={() => ctrl.setGroupedFilter('existing')}
            />
            <KpiCard
              hue="accent"
              label="Mới vào nhóm"
              value={`${s.total.fresh} KH`}
              onClick={() => ctrl.setGroupedFilter('new')}
            />
          </>
        )}
        <KpiCard
          hue="cust"
          label="Theo CIC"
          value={`${s.total.cic} KH`}
          onClick={() => ctrl.setGroupedFilter('cic')}
        />
      </div>
      <DebtTableView table={groupedSummaryTable} label={`Tổng hợp nợ nhóm ${label}`} emptyText="Kỳ này không có khách hàng nợ nhóm 2–5." />
      <div data-workspace-panel className="flex flex-wrap items-center gap-3 px-4 py-2 bg-panel">
        <div role="group" aria-label="Lọc khách hàng nợ nhóm" className="flex flex-wrap items-center gap-1 rounded-[var(--r-control)] bg-surface p-1">
          {filters.map(f => (
            <button key={f} type="button" aria-pressed={ctrl.groupedFilter === f} onClick={() => ctrl.setGroupedFilter(f)} className={segmentClass(ctrl.groupedFilter === f)}>
              {GROUPED_DEBT_FILTER_LABELS[f]}
            </button>
          ))}
        </div>
      </div>
      <DebtTableView table={groupedTable} label={`Khách hàng nợ nhóm 2–5 ${label}`} emptyText="Không có khách hàng nào ở mục này." />
    </div>
  );
}
