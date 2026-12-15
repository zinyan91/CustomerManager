import * as Tabs from '@radix-ui/react-tabs';
import { fmtMoney, fmtPercent, formatMoneyInput } from '../../lib/utils';
import {
  CASA_HOLD_MINIMUM, CASA_HOLD_RATIO, CASA_HOLD_TERM, type participationQuote,
} from '../../lib/rateParticipation';

interface Props {
  quote: ReturnType<typeof participationQuote>;
  amount: string;
  onAmountChange: (value: string) => void;
  selectedId?: number | null;
  onSelect?: (id: number) => void;
}

const tabClass = 'rounded-md px-2 py-2.5 font-bold text-ink-muted hover:text-ink focus-visible:outline-accent data-[state=active]:bg-accent data-[state=active]:text-accent-ink';

export function RateParticipationTabs({ quote, amount, onAmountChange, selectedId, onSelect }: Props) {
  return (
    <Tabs.Root defaultValue="fee" className="space-y-3 text-xs">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <div className="mb-1.5 font-bold text-ink">Chọn một trong hai điều kiện</div>
          <Tabs.List aria-label="Điều kiện tham gia" className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-panel-muted p-1">
            <Tabs.Trigger className={tabClass} value="fee">Thu phí</Tabs.Trigger>
            <Tabs.Trigger className={tabClass} value="casa">Phong tỏa CASA</Tabs.Trigger>
          </Tabs.List>
        </div>
        <label className="block w-full md:w-60">
          <span className="mb-1.5 block font-bold text-ink-muted">Số tiền giải ngân (VND)</span>
          <input
            inputMode="numeric"
            className="w-full rounded-md border border-line bg-panel p-3 text-right font-bold tabular-nums text-accent"
            value={amount}
            onChange={event => onAmountChange(formatMoneyInput(event.target.value))}
          />
        </label>
      </div>
      {(['fee', 'casa'] as const).map(mode => (
        <Tabs.Content key={mode} value={mode} className="space-y-3">
          {mode === 'casa' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/30 bg-accent-soft p-3">
              <div>
                <div className="font-bold text-ink">Số tiền phong tỏa CASA</div>
                <div className="mt-1 text-ink-muted">
                  {fmtPercent(CASA_HOLD_RATIO)} số tiền giải ngân · Tối thiểu {fmtMoney(CASA_HOLD_MINIMUM)}
                </div>
              </div>
              <strong className="text-lg tabular-nums text-accent">{fmtMoney(quote.holdAmount)}</strong>
            </div>
          )}
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left tabular-nums max-md:block md:whitespace-nowrap">
              <thead className="bg-panel-muted text-ink-muted max-md:sr-only">
                <tr>
                  <th className="p-3">Gói</th>
                  <th className="p-3">Thời gian nhận nợ</th>
                  <th className="p-3 text-right">Lãi suất cố định (%/năm)</th>
                  {mode === 'fee' && <th className="p-3 text-right">Doanh số phí tối thiểu</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line max-md:block">
                {quote.rows.map(({ tier, feeAmount }) => (
                  <tr key={tier.Id} className={`max-md:grid max-md:grid-cols-[auto_1fr_auto] max-md:items-center max-md:gap-2 max-md:p-3 ${tier.Id === selectedId ? 'bg-accent-soft' : ''}`}>
                    <td className="md:p-3 font-bold">
                      <label className="flex items-center gap-2">
                        {onSelect && <input type="radio" checked={tier.Id === selectedId}
                          onChange={() => onSelect(tier.Id)} className="accent-accent" />}
                        {tier.PackageCode}
                      </label>
                    </td>
                    <td className="md:p-3">{tier.Label}</td>
                    <td className="md:p-3 text-right font-bold text-accent">{fmtPercent(tier.RateAnnual)}</td>
                    {mode === 'fee' && (
                      <td className="md:p-3 text-right max-md:col-span-3">
                        <span className="float-left text-ink-muted md:hidden">Phí tối thiểu</span>
                        {fmtPercent(tier.MinFeeRatio)} · <strong>{fmtMoney(feeAmount)}</strong>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="leading-relaxed text-ink-muted">
            {mode === 'casa' && CASA_HOLD_TERM + ' '}{quote[mode]?.Content}
          </p>
        </Tabs.Content>
      ))}
      {quote.common.map(c => <p key={c.Id}><strong>{c.Heading}</strong> · {c.Content}</p>)}
    </Tabs.Root>
  );
}
