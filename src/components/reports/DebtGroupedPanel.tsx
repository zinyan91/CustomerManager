import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { DebtReportController } from '../../hooks/useDebtReport';
import { GROUPED_DEBT_FILTER_LABELS, type GroupedDebtFilter } from '../../lib/debtReport/groupedDebt';
import { periodLabel } from '../../lib/debtReport/transitions';
import { DebtTableView } from './DebtTableView';
import { segmentClass } from './segmentClass';

interface Props {
  ctrl: DebtReportController;
}

/** Toàn bộ khách hàng nợ nhóm 2–5 của kỳ đang xem: tổng hợp theo nhóm và danh sách chi tiết. */
export function DebtGroupedPanel({ ctrl }: Props) {
  const [expanded, setExpanded] = useState(false);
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
      <div data-workspace-panel className="flex flex-wrap items-center gap-3 px-4 py-2 bg-panel">
        <div role="group" aria-label="Lọc khách hàng nợ nhóm" className="flex flex-wrap items-center gap-1 rounded-[var(--r-control)] bg-surface p-1">
          {filters.map(f => (
            <button
              key={f}
              type="button"
              aria-label={`${GROUPED_DEBT_FILTER_LABELS[f]} ${counts[f]} khách hàng`}
              aria-pressed={ctrl.groupedFilter === f}
              onClick={() => ctrl.setGroupedFilter(f)}
              className={`${segmentClass(ctrl.groupedFilter === f)} whitespace-nowrap`}
            >
              {GROUPED_DEBT_FILTER_LABELS[f]}
              <span className="ml-2 font-mono tabular-nums">{counts[f]}</span>
            </button>
          ))}
        </div>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}
          className="ml-auto inline-flex cursor-pointer items-center gap-2 rounded-[var(--r-control)] px-3 py-2 font-semibold text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent">
          {expanded ? 'Thu gọn tổng hợp' : 'Xem tổng hợp'}
          <ChevronDown aria-hidden="true" className={`size-4 ${expanded ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {expanded && (
        <div className="[&_th]:whitespace-nowrap! [&_th_span]:max-w-none! [&_th_span]:whitespace-nowrap! [&_td]:py-1.5! [&_th]:py-2! [&_td:first-child]:min-w-28! [&_th:first-child]:min-w-28!">
          <DebtTableView table={groupedSummaryTable} label={`Tổng hợp nợ nhóm ${label}`} emptyText="Kỳ này không có khách hàng nợ nhóm 2–5." />
        </div>
      )}
      <div className="[&_td.w-20]:whitespace-nowrap [&_th.w-20]:min-w-24 [&_td]:py-2!">
        <DebtTableView table={groupedTable} label={`Khách hàng nợ nhóm 2–5 ${label}`} emptyText="Không có khách hàng nào ở mục này." />
      </div>
    </div>
  );
}
