import { CalendarClock, CalendarDays, ClockAlert, CircleAlert, Check } from 'lucide-react';
import type { DateBucket } from '../../lib/loanTracking/management';

const cards = [
  { id: 'thirty', label: '16–30 ngày', icon: CalendarDays, hue: 'accent', tone: 'text-accent' },
  { id: 'fifteen', label: '6–15 ngày', icon: CalendarClock, hue: 'warn', tone: 'text-warn' },
  { id: 'five', label: '1–5 ngày', icon: ClockAlert, hue: 'warn', tone: 'bg-warn text-surface rounded-md p-0.5' },
  { id: 'due', label: 'Đến hạn hoặc quá hạn', icon: CircleAlert, hue: 'neg', tone: 'text-neg' },
] as const;

interface Props {
  groups: Record<DateBucket, readonly unknown[]>;
  deposits?: boolean;
  active: DateBucket | null;
  onSelect?: (bucket: DateBucket | null) => void;
}

export function LoanDateCards({ groups, active, onSelect, deposits }: Props) {
  return (
    <div role="group" aria-label={deposits ? 'Lọc sổ theo ngày đáo hạn' : onSelect ? 'Lọc khoản vay theo ngày' : 'Khoản vay theo ngày'} className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-4 pb-4 pt-1 bg-surface">
      {cards.map(({ id, label, icon: Icon, hue, tone }) => {
        const Tag = onSelect ? 'button' : 'div';
        const selected = id === active;
        return (
          <Tag key={id} {...(onSelect ? { type: 'button' as const, 'aria-pressed': selected, onClick: () => onSelect(selected ? null : id) } : {})} data-metric-tone={hue}
            className="loan-date-card flex items-center gap-2 text-left enabled:cursor-pointer focus-visible:outline-2 focus-visible:outline-accent">
            <Icon aria-hidden="true" className={`size-5 shrink-0 ${tone}`} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-ink-muted">{label}</span>
              <span className="block mt-1 font-bold tabular-nums text-[var(--metric-color)]">
                <span className="text-lg">{groups[id].length.toLocaleString('vi-VN')}</span> {deposits ? 'sổ' : 'khoản'}
              </span>
            </span>
            {selected && <Check aria-hidden="true" className="size-4 shrink-0 text-ink" />}
          </Tag>
        );
      })}
    </div>
  );
}
