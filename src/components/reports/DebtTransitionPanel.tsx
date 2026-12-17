import { ArrowRight } from 'lucide-react';
import type { DebtReportController, TransitionFilter } from '../../hooks/useDebtReport';
import { periodLabel } from '../../lib/debtReport/transitions';
import { DebtFilterBar } from './DebtFilterBar';
import { DebtTableView } from './DebtTableView';

interface Props {
  ctrl: DebtReportController;
}

const FILTERS: { id: TransitionFilter; label: string; tone?: string }[] = [
  { id: 'changed', label: 'Đổi nhóm' },
  { id: 'worse', label: 'Xấu hơn', tone: 'bg-neg-soft text-neg' },
  { id: 'better', label: 'Tốt hơn', tone: 'bg-pos-soft text-pos' },
  { id: 'new', label: 'KH mới' },
  { id: 'closed', label: 'Hết dư nợ' },
];

export function DebtTransitionPanel({ ctrl }: Props) {
  const { summary, transitionTable, previous, current } = ctrl;
  if (!current || !previous || !summary || !transitionTable) {
    return (
      <div className="p-4 text-ink-muted">
        Cần nạp ít nhất hai kỳ và chọn kỳ so sánh để xem khách hàng chuyển nhóm nợ.
      </div>
    );
  }
  return (
    <div className="divide-y divide-line">
      <div data-workspace-panel className="flex flex-wrap items-center justify-between gap-2 bg-panel px-4 py-2">
        <DebtFilterBar label="Lọc diễn biến" active={ctrl.transitionFilter} onSelect={ctrl.setTransitionFilter}
          options={FILTERS.map(f => ({
            ...f,
            count: f.id === 'changed' ? ctrl.changedCount : summary.find(s => s.kind === f.id)?.count ?? 0,
          }))}
        />
        <span className="inline-flex items-center gap-2 font-medium tabular-nums text-ink-muted">
          Nhóm CIC {periodLabel(previous.period)}
          <ArrowRight aria-hidden="true" className="size-4" />
          {periodLabel(current.period)}
        </span>
      </div>
      <DebtTableView pageScroll table={transitionTable} label="Khách hàng chuyển nhóm nợ" emptyText="Không có khách hàng nào ở mục này." />
    </div>
  );
}
