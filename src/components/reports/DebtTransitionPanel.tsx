import type { DebtReportController, TransitionFilter } from '../../hooks/useDebtReport';
import { periodLabel, TRANSITION_LABELS } from '../../lib/debtReport/transitions';
import type { DebtTransitionKind } from '../../types/debtReport';
import { KpiCard, type KpiHue } from '../ui/KpiCard';
import { DebtTableView } from './DebtTableView';
import { segmentClass } from './segmentClass';

interface Props {
  ctrl: DebtReportController;
}

const HUE: Record<DebtTransitionKind, KpiHue> = { worse: 'neg', better: 'pos', new: 'accent', closed: 'cust' };

const FILTERS: { id: TransitionFilter; label: string }[] = [
  { id: 'changed', label: 'Đổi nhóm' },
  { id: 'worse', label: 'Xấu hơn' },
  { id: 'better', label: 'Tốt hơn' },
  { id: 'new', label: 'KH mới' },
  { id: 'closed', label: 'Hết dư nợ' },
  { id: 'cic', label: 'Theo CIC' },
];

export function DebtTransitionPanel({ ctrl }: Props) {
  const { summary, transitionTable, previous, current, groupedSummary } = ctrl;
  if (!current || !previous || !summary || !transitionTable) {
    return (
      <div className="p-4 text-ink-muted">
        Cần nạp ít nhất hai kỳ và chọn kỳ so sánh để xem khách hàng chuyển nhóm nợ.
      </div>
    );
  }
  return (
    <div className="divide-y divide-line">
      <div className="grid gap-3 p-4 grid-cols-2 lg:grid-cols-5 bg-surface">
        {summary.map(s => (
          <KpiCard
            key={s.kind}
            hue={HUE[s.kind]}
            label={TRANSITION_LABELS[s.kind]}
            value={`${s.count} KH`}
            onClick={() => ctrl.setTransitionFilter(s.kind)}
          />
        ))}
        <KpiCard
          hue="warn"
          label="Theo CIC"
          value={`${groupedSummary?.total.cic ?? 0} KH`}
          onClick={() => ctrl.setTransitionFilter('cic')}
        />
      </div>
      <div data-workspace-panel className="flex flex-wrap items-center gap-3 px-4 py-2 bg-panel">
        <span className="text-ink-muted">
          So nhóm nợ tham chiếu CIC {periodLabel(previous.period)} → {periodLabel(current.period)}
        </span>
        <div role="group" aria-label="Lọc diễn biến" className="flex flex-wrap items-center gap-1 rounded-[var(--r-control)] bg-surface p-1">
          {FILTERS.map(f => (
            <button key={f.id} type="button" aria-pressed={ctrl.transitionFilter === f.id} onClick={() => ctrl.setTransitionFilter(f.id)} className={segmentClass(ctrl.transitionFilter === f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <DebtTableView table={transitionTable} label="Khách hàng chuyển nhóm nợ" emptyText="Không có khách hàng nào ở mục này." />
    </div>
  );
}
