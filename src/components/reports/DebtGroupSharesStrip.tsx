import type { DebtGroup, DebtGroupShares } from '../../lib/debtReport/groupShares';
import { formatDebtCell } from '../../lib/debtReport/tables';
import { fmtNumber } from '../../lib/utils';

const tones: Record<DebtGroup, string> = {
  1: 'text-g1', 2: 'text-g2', 3: 'text-g3', 4: 'text-g4', 5: 'text-g5',
};

export function DebtGroupSharesStrip({ shares }: { shares: DebtGroupShares }) {
  return (
    <div role="group" aria-label="Tỷ lệ nợ theo nhóm" className="grid grid-cols-5 divide-x divide-line bg-panel py-3">
      {shares.groups.map(({ group, share, count }) => (
        <div key={group} className={`flex flex-col items-center justify-center gap-1 px-1 sm:flex-row sm:gap-2 lg:gap-3 sm:px-2 ${tones[group]}`}>
          <svg aria-hidden="true" viewBox="0 0 40 40" className="size-9 shrink-0 sm:size-11 lg:size-14">
            <circle cx="20" cy="20" r="17" fill="none" stroke="var(--color-line)" strokeWidth="4" />
            <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" strokeWidth="4"
              pathLength="100" strokeDasharray={`${share * 100} 100`} transform="rotate(-90 20 20)" />
            <text x="20" y="25" fill="currentColor" textAnchor="middle" fontSize="15" fontWeight="700">{group}</text>
          </svg>
          <div className="text-center sm:text-left">
            <div className="text-xs font-medium text-ink-muted">Nhóm {group}</div>
            <strong className="text-xs tabular-nums sm:text-base lg:text-lg">{formatDebtCell('percent', share, fmtNumber)}</strong>
          </div>
          <span className="hidden text-xs tabular-nums text-ink-muted xl:inline">{fmtNumber(count, '0')} KH</span>
        </div>
      ))}
    </div>
  );
}
