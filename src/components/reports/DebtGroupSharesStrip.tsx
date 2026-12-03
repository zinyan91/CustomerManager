import type { DebtGroup, DebtGroupShares } from '../../lib/debtReport/groupShares';
import { formatDebtCell } from '../../lib/debtReport/tables';
import { fmtNumber } from '../../lib/utils';
import { KpiCard, type KpiHue } from '../ui/KpiCard';

interface Props {
  shares: DebtGroupShares;
}

/** Nhóm 1 đủ tiêu chuẩn, nhóm 2 cần chú ý, nhóm 3–5 là nợ xấu. */
const GROUP_HUE: Record<DebtGroup, KpiHue> = { 1: 'pos', 2: 'warn', 3: 'neg', 4: 'neg', 5: 'neg' };

const percent = (v: number) => formatDebtCell('percent', v, n => fmtNumber(n, ''));
const money = (v: number) => formatDebtCell('money', v, n => fmtNumber(n, ''));

/** Tỷ lệ dư nợ nhóm 1–5 trên tổng dư nợ của kỳ đang xem, hiện chung cho mọi phần của Báo cáo nợ. */
export function DebtGroupSharesStrip({ shares }: Props) {
  return (
    <div role="group" aria-label="Tỷ lệ nợ theo nhóm" className="grid gap-3 p-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 bg-surface">
      {shares.groups.map(g => (
        <KpiCard
          key={g.group}
          hue={GROUP_HUE[g.group]}
          label={`Nhóm ${g.group}`}
          value={percent(g.share)}
          subtext={`${money(g.debt)} · ${g.count} KH`}
        />
      ))}
      <KpiCard
        hue="accent"
        label="Tổng dư nợ"
        value={percent(shares.debt > 0 ? 1 : 0)}
        subtext={`${money(shares.debt)} · ${shares.count} KH`}
      />
    </div>
  );
}
