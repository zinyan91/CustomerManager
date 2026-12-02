import type { DebtReportController, TransitionFilter } from '../../hooks/useDebtReport';
import { periodLabel, TRANSITION_LABELS } from '../../lib/debtReport/transitions';
import type { DebtTransitionKind } from '../../types/debtReport';
import { KpiCard, type KpiHue } from '../ui/KpiCard';
import { fmtNumber } from '../../lib/utils';
import { DebtTableView } from './DebtTableView';
import { segmentClass } from './segmentClass';

interface Props {
  ctrl: DebtReportController;
}

const HUE: Record<DebtTransitionKind, KpiHue> = { worse: 'neg', better: 'pos', new: 'accent', closed: 'cust' };

/** Một dòng giải thích dưới số khách hàng của mỗi thẻ. */
function cardNote(kind: DebtTransitionKind, from: string, to: string): string {
  if (kind === 'worse') return `Nhóm ${to} cao hơn ${from}`;
  if (kind === 'better') return `Nhóm ${to} thấp hơn ${from}`;
  if (kind === 'new') return `Có ở ${to}, chưa có ở ${from}`;
  return `Có ở ${from}, không còn ở ${to}`;
}

const FILTERS: { id: TransitionFilter; label: string }[] = [
  { id: 'changed', label: 'Đổi nhóm' },
  { id: 'worse', label: 'Xấu hơn' },
  { id: 'better', label: 'Tốt hơn' },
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
      <div className="grid gap-3 p-4 grid-cols-2 lg:grid-cols-4 bg-surface">
        {summary.map(s => (
          <KpiCard
            key={s.kind}
            hue={HUE[s.kind]}
            label={TRANSITION_LABELS[s.kind]}
            value={`${s.count} KH`}
            subtext={<>{cardNote(s.kind, periodLabel(previous.period), periodLabel(current.period))}<br />Dư nợ{s.kind === 'closed' ? ` ${periodLabel(previous.period)}` : ''} {fmtNumber(s.debt, '0')}</>}
            onClick={() => ctrl.setTransitionFilter(s.kind)}
          />
        ))}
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
