import { useId } from 'react';
import type { MemberTarget } from '../../lib/memberTargets';
import type { memberCompletion, memberActuals } from '../../lib/memberCompletion';
import { fmtPercent } from '../../lib/utils';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 6 });

export function MemberKpiCard({ member, result, actuals, month }: {
  member: MemberTarget; actuals: ReturnType<typeof memberActuals>; result: ReturnType<typeof memberCompletion>; month: string;
}) {
  const title = useId();
  const { name, role, rank, metrics } = member;
  const tone = !result ? 'accent' : result.completion >= 1 ? 'pos' : 'warn';
  const status = !rank ? 'Chưa có cấp bậc' : !month ? 'Chưa có kỳ KPI' : 'Chưa đủ dữ liệu';
  return <article aria-labelledby={title} data-metric-tone={tone}
    className="workspace-kpi-card @container min-w-0 p-4">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 id={title} className="font-semibold wrap-anywhere">{name}</h3>
        <div className="mt-1 text-sm text-ink-muted">
          {[rank || role, month && `${month.slice(5)}/${month.slice(0, 4)}`].filter(Boolean).join(' · ')}
        </div>
      </div>
      {result ? <div className="text-right">
        <div className="text-xs text-ink-muted">Hoàn thành KPI</div>
        <strong className="num-lead font-mono text-[color:var(--metric-color)]">{fmtPercent(result.completion)}</strong>
      </div> : <span className="text-sm font-medium text-ink-muted">{status}</span>}
    </header>
    {metrics.length > 0 && <table className="mt-3 w-full table-fixed @max-lg:block text-right text-sm tabular-nums">
      <thead className="@max-lg:block text-xs text-ink-muted">
        <tr className="border-y border-line @max-lg:grid @max-lg:grid-cols-4">
          <th className="w-[31%] py-2 text-left font-medium @max-lg:hidden">Chỉ tiêu</th>
          <th scope="col" className="py-2 text-left font-medium">Đơn vị</th>
          <th className="py-2 font-medium">{result ? 'Kế hoạch' : 'Định mức'}</th>
          <th className="py-2 font-medium">Thực hiện</th>
          <th className="py-2 font-medium">Đạt (%)</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line @max-lg:block">
        {metrics.map(({ id, label, unit, value }) => {
          const row = result?.rows.find(item => item.id === id);
          return <tr key={id} className="@max-lg:grid @max-lg:grid-cols-4">
            <th scope="row" className="py-2 pr-2 text-left font-medium @max-lg:col-span-4 @max-lg:pb-0">
              {label}
            </th>
            <td className="py-2 pr-1 text-left text-ink-muted">{unit}</td>
            <td className="py-2 wrap-anywhere">{number.format(row?.plan ?? value)}</td>
            <td className="py-2 wrap-anywhere">{actuals[id] == null ? '—' : number.format(actuals[id])}</td>
            <td className="py-2 font-semibold wrap-anywhere">{row ? fmtPercent(row.completion) : '—'}</td>
          </tr>;
        })}
      </tbody>
    </table>}
  </article>;
}
