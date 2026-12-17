import type { DebtGroup, DebtGroupShares } from '../../lib/debtReport/groupShares';
import { formatDebtCell } from '../../lib/debtReport/tables';
import { fmtNumber } from '../../lib/utils';

const tones: Record<DebtGroup, string> = {
  1: 'text-g1', 2: 'text-g2', 3: 'text-g3', 4: 'text-g4', 5: 'text-g5',
};

export function DebtGroupSharesStrip({ shares }: { shares: DebtGroupShares }) {
  return (
    <div role="group" aria-label="Tỷ lệ nợ theo nhóm" className="grid grid-cols-5 gap-1 bg-panel px-4 py-3 sm:gap-5">
      {shares.groups.map(({ group, share }) => (
        <div key={group} className={tones[group]}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="text-xs font-medium text-ink-muted">Nhóm {group}</span>
            <strong className="font-mono text-xs sm:text-sm">{formatDebtCell('percent', share, fmtNumber)}</strong>
          </div>
          <div aria-hidden="true" className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-current" style={{ width: `${share * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
