import { ranges, trendPeriods, trendReport, trendTitle, type TrendRange } from '../../lib/businessResult/trends';
import type { resultOverview } from '../../lib/businessResult/resultOverview';
import { signed, tone } from '../../lib/businessResult/metricCard';
import { Bars } from './BusinessResultChanges';

interface Props {
  view: ReturnType<typeof resultOverview>;
  range: TrendRange;
  focus: string;
  onRange: (range: TrendRange) => void;
  onDate: (date: string) => void;
}

export function BusinessTrends({ view, range, focus, onRange, onDate }: Props) {
  const report = trendReport(view, range, focus);
  const periods = trendPeriods(view.dates.map(d => d.date), range);
  const title = trendTitle(view.date, range);
  return <section className="sample-report trend-report" aria-label="Biểu đồ biến động">
    <div className="sample-between mb-4">
      <select aria-label="Kỳ biến động" value={periods.find(d => trendTitle(d, range) === title) ?? view.date}
        onChange={e => onDate(e.target.value)}>
        {periods.map(date => <option key={date} value={date}>{trendTitle(date, range)}</option>)}
      </select>
      <div className="sample-toggle">
        {(Object.keys(ranges) as TrendRange[]).map(key => <button type="button" key={key}
          aria-pressed={range === key} onClick={() => onRange(key)}>{ranges[key]}</button>)}
      </div>
    </div>
    <div className={'sample-grid trend-grid ' + range}>
      {report.charts.map(chart => <article key={chart.id} className={'sample-chart ' + (chart.id === focus ? 'highlight ' : '') +
        (['huyDong','casa','soKh'].includes(chart.id) ? 'teal' : 'blue')}>
        <h3>{chart.label}</h3>
        {chart.total === null ? <p>Chưa đủ số liệu so sánh</p> :
          <p>{chart.span} <strong className={tone(chart.total)}>{signed(chart.total)}</strong> {chart.unit}</p>}
        <Bars bars={chart.bars} />
      </article>)}
    </div>
  </section>;
}
