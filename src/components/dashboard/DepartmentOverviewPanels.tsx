import { Link } from 'react-router';
import type { DepartmentAlertsState } from '../../hooks/useDepartmentAlerts';
import type { DepartmentOfficerDebt } from '../../lib/dashboard/departmentMetrics';
import type { DisbursementHighlight } from '../../lib/dashboard/leaderReports';
import { alertCounts, billions, loanFlows, rankedDebt } from '../../lib/dashboard/departmentOverview';
import { disbursementPeriodLabel } from '../../lib/disbursementReport/periodLabel';
import { reportCenterTabPath } from '../../lib/routes';
import { PANEL } from '../../lib/uiClasses';
import { fmtDate, todayIso } from '../../lib/utils';
import { LoadingState } from '../ui/FeedbackStates';

const panel = PANEL + ' min-w-0 px-4 py-3 text-sm tabular-nums';
const heading = 'flex items-center justify-between gap-2 font-semibold mb-2';
const dateStyle = 'text-xs font-normal text-ink-muted';
const alerts = [
  ['rate', 'Điều chỉnh lãi suất'], ['kunn', 'KUNN đến hạn'],
  ['credit', 'HMTD hết hạn'], ['collateral', 'Định giá TSBĐ'],
] as const;

export function AlertSummary({ state, canTrack }: { state: DepartmentAlertsState; canTrack: boolean }) {
  return <section className={panel + ' border-t-2 border-t-warn'}>
    <h2 className={heading}>Cảnh báo đến hạn <span className={dateStyle}>{fmtDate(todayIso())}</span></h2>
    <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 text-xs">
      <span /><span className="text-ink-muted">Quá hạn</span><span className="text-ink-muted">Sắp đến hạn</span>
      {alerts.map(([id, label]) => {
        const counts = alertCounts(id === 'rate' ? state.rate?.rows : state.alerts?.[id]);
        const href = id === 'rate' ? reportCenterTabPath('loan-tracking') : reportCenterTabPath('alerts') + '&alert=' + id;
        const error = id === 'rate' ? state.rateError : state.alertError;
        return <div key={id} className="col-span-3 grid grid-cols-subgrid items-center border-b border-line/60 last:border-0 py-1.5 relative hover:bg-surface">
          {id === 'rate' && !canTrack ? <span>{label}</span> :
            <Link className="after:absolute after:inset-0 hover:text-accent" to={href}>{label}</Link>}
          <strong className={'text-right ' + (counts?.overdue ? 'text-neg' : 'text-ink-muted')}>{error ? '—' : counts?.overdue ?? '—'}</strong>
          <strong className={'text-right ' + (counts?.upcoming ? 'text-warn' : 'text-ink-muted')}>{error ? '—' : counts?.upcoming ?? '—'}</strong>
        </div>;
      })}
    </div>
    {state.rate === null && !state.rateError && <p className={dateStyle}>Chưa nạp báo cáo khoản vay.</p>}
    {[state.rateError, state.alertError].map((error, i) => error && <p key={i} role="alert" className="text-neg">{error}</p>)}
  </section>;
}

type PanelState = { loading: boolean; error?: string };

export function FlowSummary({ data, loading, error }: PanelState & { data?: DisbursementHighlight | null }) {
  return <section className={panel + ' border-t-2 border-t-pos relative hover:border-pos'}>
    <h2 className={heading}><Link className="after:absolute after:inset-0" to={reportCenterTabPath('disbursement')}>Thu nợ và giải ngân</Link>
      {data && <span className={dateStyle}>{disbursementPeriodLabel(data.period)}</span>}</h2>
    {error ? <p role="alert" className="text-neg">{error}</p> : loading ? <LoadingState size="sm" /> : !data ?
      <p className={dateStyle}>Chưa có số liệu.</p> :
      <dl>{loanFlows(data).map(({ label, amount }, index) =>
        <div key={label} className="flex items-center justify-between gap-2 border-b border-line/60 last:border-0 py-2.5">
          <dt className="text-ink-muted">{label}</dt>
          <dd className={'font-bold text-base ' + (index !== 2 ? '' : amount < 0 ? 'text-neg' : amount > 0 ? 'text-pos' : '')}>
            {index === 2 && amount > 0 ? '+' : ''}{billions(amount)}
          </dd>
        </div>)}</dl>}
  </section>;
}

export function OfficerRanking({ data, period, loading, error }: PanelState & { data: DepartmentOfficerDebt | null; period?: string }) {
  return <section className={panel + ' border-t-2 border-t-kpi-cust relative hover:border-accent'}>
    <h2 className={heading}><Link className="after:absolute after:inset-0" to={reportCenterTabPath('debt')}>Quy mô dư nợ theo nhân sự</Link>
      {period && <span className={dateStyle}>{fmtDate(period)}</span>}</h2>
    {error ? <p role="alert" className="text-neg">{error}</p> : loading ? <LoadingState size="sm" /> :
      !data?.rows.length ? <p className={dateStyle}>Chưa có số liệu dư nợ.</p> :
      <ol className="grid gap-y-2 py-1 text-xs">
        {rankedDebt(data).map(row => <li key={row.code} className="grid grid-cols-[minmax(110px,24%)_1fr_90px] items-center gap-3">
          <span>{row.name}</span>
          <div className="h-2.5 bg-panel-muted rounded-full"><div className="h-full rounded-full bg-accent" style={{ width: row.width + '%' }} /></div>
          <strong className="text-right">{billions(row.total)}</strong>
        </li>)}
      </ol>}
  </section>;
}
