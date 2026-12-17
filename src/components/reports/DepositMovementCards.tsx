import { depositLabels, type DepositKind } from '../../lib/depositMovement';
import { currentSavingsBalance, type SavingsReportRow } from '../../lib/savingsPortfolioReport';
import { fmtDate } from '../../lib/utils';
import { billions } from '../../lib/dashboard/departmentOverview';

const groups = [
  ['new', 'pos'], ['existing', 'accent'], ['renewed', 'cust'], ['unknown', 'warn'],
] as const;

interface Props {
  rows: SavingsReportRow[];
  from: string;
  to: string;
  active: DepositKind | null;
  onSelect: (kind: DepositKind | null) => void;
}

const balance = (rows: SavingsReportRow[]) => billions(rows.reduce((sum, row) => sum + currentSavingsBalance(row), 0));

export function DepositMovementCards({ rows, from, to, active, onSelect }: Props) {
  return <section className="px-4 pt-3 bg-surface text-xs tabular-nums" aria-label="Biến động sổ tiền gửi">
    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
      <h2 className="font-semibold text-sm">So sánh số dư {fmtDate(from)} – {fmtDate(to)}</h2>
      <button type="button" className="cursor-pointer text-accent font-semibold hover:underline" aria-pressed={!active}
        onClick={() => onSelect(null)}>Tất cả · {rows.length.toLocaleString('vi-VN')} sổ · {balance(rows)}</button>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {groups.map(([key, hue]) => {
        const subset = rows.filter(row => row.depositKind === key);
        return <button type="button" key={key} data-metric-tone={hue} aria-pressed={active === key}
          onClick={() => onSelect(active === key ? null : key)}
          className="loan-date-card flex flex-col items-start gap-1 text-left cursor-pointer focus-visible:outline-accent">
          <span className="font-semibold">{depositLabels[key]}</span>
          <strong className="text-lg text-[var(--metric-color)]">{balance(subset)}</strong>
          <span className="text-ink-muted">{subset.length.toLocaleString('vi-VN')} sổ</span>
        </button>;
      })}
    </div>
  </section>;
}
