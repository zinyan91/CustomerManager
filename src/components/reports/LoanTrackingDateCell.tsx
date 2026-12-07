import { dateBucket, type DateBucket } from '../../lib/loanTracking/management';
import { loanDateLabel } from '../../lib/loanTracking/exportWorkbook';
import { daysUntil } from '../../lib/utils';

const colors: Record<DateBucket, string> = {
  due: 'bg-neg-soft text-neg font-semibold',
  five: 'bg-warn text-surface font-semibold',
  fifteen: 'bg-warn-soft text-warn font-semibold',
  thirty: 'bg-accent-soft text-accent',
};

export function LoanTrackingDateLegend() {
  const labels: Record<DateBucket, string> = {
    thirty: '16–30 ngày', fifteen: '6–15 ngày', five: '1–5 ngày', due: 'Đến hạn hoặc quá hạn',
  };
  return (
    <ul aria-label="Màu cảnh báo theo số ngày còn lại" className="flex flex-wrap gap-2 px-4 pb-3 text-xs">
      {(['thirty', 'fifteen', 'five', 'due'] as const).map(tone => (
        <li key={tone} className={`rounded px-2 py-1 ${colors[tone]}`}>{labels[tone]}</li>
      ))}
    </ul>
  );
}

export function LoanTrackingDateCell({ date, today, highlight = true, className = 'px-3 py-2' }: {
  date: string | null;
  today: string;
  highlight?: boolean;
  className?: string;
}) {
  const tone = highlight ? dateBucket(date, today) : null;
  const days = daysUntil(date, today);
  const state = days === null ? '' : days < 0 ? `Quá hạn ${-days} ngày` : days === 0 ? 'Đến hạn hôm nay' : `Còn ${days} ngày`;
  return (
    <td className={`${className} tabular-nums ${tone ? colors[tone] : ''}`}>
      {loanDateLabel(date)}
      {tone && <span className="sr-only">, {state}</span>}
    </td>
  );
}
