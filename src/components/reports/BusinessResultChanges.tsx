import { Link } from 'react-router';
import { reportCenterTabPath } from '../../lib/routes';
import { yearProgress } from '../../lib/dashboard/departmentOverview';
import { useState, type CSSProperties } from 'react';
import type { ResultMetric, ResultBar, resultOverview } from '../../lib/businessResult/resultOverview';
import './businessResultPreview.css';
import { metricCard, selectCards, signed, tone } from '../../lib/businessResult/metricCard';

const tones = ['blue', 'orange', 'teal', 'purple', 'blue', 'orange', 'purple', 'teal'];

function MetricCard({ metric, color, date }: { metric: ResultMetric; color: string; date?: string }) {
  const m = metricCard(metric);
  return (
    <article className={'sample-kpi ' + color}>
      <h2>{date ? <Link to={reportCenterTabPath('kqkd') + '&cutoff=' + date + '&metric=' + metric.id} className="after:absolute after:inset-0">{m.label}</Link> : m.label}</h2>
      <div className="sample-value"><b>{m.actual}</b> {m.unit}</div>
      <div className="sample-plan">Kế hoạch năm <strong>{m.plan}</strong></div>
      <dl>
        {m.items.map(item => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd className={item.color}>{item.text}</dd>
          </div>
        ))}
      </dl>
      <div className="sample-between">Hoàn thành kế hoạch <strong>{m.percent}</strong></div>
      <div className="sample-track relative">
        <div style={{ width: m.progress + '%' }} />
        {date && metric.percent !== null && <span className="absolute -top-1 h-[15px] w-0.5 bg-ink" style={{ left: yearProgress(date) + '%' }} />}
      </div>
    </article>
  );
}

export function Bars({ bars }: { bars: ResultBar[] }) {
  const values = bars.map(p => p.delta ?? 0);
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const range = high - low || 1;
  const zero = 20 + high / range * 72;
  return (
    <div className="sample-bars" style={{ '--zero': zero + 'px' } as CSSProperties}>
      {bars.map(({ label, delta }) => {
        const size = Math.abs(delta ?? 0) / range * 72;
        const down = (delta ?? 0) < 0;
        return (
          <div className="sample-slot" key={label}>
            <span>{label}</span>
            {delta !== null && <>
              <i className={tone(delta)} style={{ top: down ? zero : zero - size, height: size }} />
              <strong className={tone(delta)} style={{ top: down ? zero + size + 1 : zero - size - 19 }}>{signed(delta)}</strong>
            </>}
          </div>
        );
      })}
    </div>
  );
}

type Overview = ReturnType<typeof resultOverview>;

export function DepartmentCards({ view }: { view: Overview }) {
  const cards = selectCards(view.metrics);
  return <section className="sample-report department-cards" aria-label="Chỉ tiêu kinh doanh">
    <div className="sample-grid result-six">
      {cards.map((m, i) => <MetricCard key={m.id} metric={m} color={tones[i]} date={view.date} />)}
    </div>
  </section>;
}

export function ResultCharts({ metrics, weekTitle }: Pick<Overview, 'metrics' | 'weekTitle'>) {
  const [monthly, setMonthly] = useState(false);
  if (!metrics.length) return null;
  const cards = selectCards(metrics, 4);
  return (
    <>
      <div className={cards.length > 4 ? 'sample-grid result-six' : 'sample-grid'}>
        {cards.map((m, i) => <MetricCard key={m.id} metric={m} color={tones[i]} />)}
      </div>
      <div className="sample-between sample-heading">
        <h2>{monthly ? 'Biến động 3 tháng gần nhất' : weekTitle}</h2>
        <div className="sample-toggle">
          <button aria-pressed={!monthly} onClick={() => setMonthly(false)}>Tuần</button>
          <button aria-pressed={monthly} onClick={() => setMonthly(true)}>Tháng</button>
        </div>
      </div>
      <div className="sample-grid">
        {metrics.map((m, i) => {
          const total = monthly ? m.monthTotal : m.weekTotal;
          return (
            <article className={'sample-chart ' + tones[i]} key={m.id}>
              <h3>{m.label}</h3>
              <p>{monthly ? 'Cộng 3 tháng' : 'Từ đầu tuần'} <strong className={tone(total)}>{signed(total)}</strong> {m.unit}</p>
              <Bars bars={monthly ? m.months : m.week} />
            </article>
          );
        })}
      </div>
      <h2 className="sample-heading">Bảng chi tiết</h2>
    </>
  );
}

export function ResultDatePicker({ view, onDate }: { view: Overview; onDate: (date: string) => void }) {
  if (!view.date) return null;
  return (
    <div className="result-date text-xs font-medium">
        <label>Ngày chốt
        <select className="ml-2 rounded-md border border-line bg-panel px-2 py-1.5 font-semibold" value={view.date} onChange={e => onDate(e.target.value)}>
          {view.dates.slice().reverse().map(p => <option key={p.column.id} value={p.date}>{p.column.label}</option>)}
        </select>
        </label>
    </div>
  );
}
