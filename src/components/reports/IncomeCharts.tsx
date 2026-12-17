import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { IncomeReport } from '../../types/businessResult';
import { incomeSeries } from '../../lib/businessResult/incomeSeries';

const groups = [
  [
    ['income', 'Thu hoạt động', '#3478d9'],
    ['cost', 'Chi hoạt động', '#e58332'],
  ],
  [
    ['gross', 'Lợi nhuận trước dự phòng', '#8496b4'],
    ['profit', 'Lợi nhuận trước thuế', '#099779'],
  ],
] as const;

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const millions = (value: number | null) => value == null ? '—' : number.format(value / 1e6);

export function IncomeCharts({ report }: { report: IncomeReport }) {
  const { months, total } = incomeSeries(report);
  return <div className="grid gap-4 p-3 tabular-nums">
    {groups.map(group => <section key={group[0][0]} className="rounded-xl border border-line bg-panel p-4 shadow-sm"
      aria-label={group.map(item => item[1]).join(' và ')}>
      <div className="mb-4 flex flex-wrap gap-x-8 gap-y-2">
        {group.map(([key, label, color]) => <div key={key}>
          <h3 className="flex items-center gap-2 text-sm font-medium text-ink-muted">
            <span className="size-3 rounded-sm" style={{ background: color }} />{label}
          </h3>
          <div className="text-xl font-bold">{millions(total[key])}</div>
        </div>)}
        {group[0][0] === 'gross' && <div className="ms-auto text-end">
          <div className="text-sm text-ink-muted">Dự phòng rủi ro</div>
          <div className="text-xl font-bold">{millions(total.provision)}</div>
        </div>}
      </div>
      <ResponsiveContainer width="100%" height={218}>
        <BarChart data={months} barGap={2} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="4 4" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--color-ink-muted)' }} />
          <YAxis width={52} tickFormatter={millions} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--color-ink-muted)' }} />
          <ReferenceLine y={0} stroke="var(--color-ink-muted)" />
          <Tooltip cursor={{ fill: 'var(--color-panel-muted)' }} formatter={v => millions(Number(v))}
            contentStyle={{ background: 'var(--color-panel)', borderColor: 'var(--color-line)', borderRadius: 8, fontSize: 13 }} />
          {group.map(([key, label, color]) => <Bar key={key} name={label} dataKey={key} fill={color}
            maxBarSize={34} radius={[3,3,0,0]} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </section>)}
  </div>;
}
