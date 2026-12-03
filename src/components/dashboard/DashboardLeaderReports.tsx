import type { ReactNode } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PANEL } from '../../lib/uiClasses';
import { fmtNumber } from '../../lib/utils';
import { formatDebtCell } from '../../lib/debtReport/tables';
import { periodLabel } from '../../lib/debtReport/transitions';
import type { Block, LeaderReports } from '../../hooks/useLeaderReports';
import { DebtGroupSharesStrip } from '../reports/DebtGroupSharesStrip';
import { BusinessResultTable } from '../reports/BusinessResultTable';
import { KpiCard } from '../ui/KpiCard';

interface Props {
  reports: LeaderReports | null;
  loading: boolean;
  onReload: () => void;
}

// Đường thật của Trung tâm báo cáo; đường cũ /tools/reports chuyển hướng và làm mất ?tab=
const REPORT_CENTER_PATH = '/hub/reports';

const money = (v: number) => formatDebtCell('money', v, n => fmtNumber(n, ''));

/** Khung một báo cáo: tiêu đề kèm kỳ, nút xem chi tiết mở đúng tab ở Trung tâm báo cáo. */
function ReportPanel<T>({ title, period, tab, block, loading, empty, children }: {
  title: string;
  period: string | null;
  tab: string;
  block: Block<T> | undefined;
  loading: boolean;
  empty: string;
  children: (data: T) => ReactNode;
}) {
  const navigate = useNavigate();
  const id = `leader-report-${tab}`;
  return (
    <section aria-labelledby={id} className={`${PANEL} overflow-hidden min-w-0`}>
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-line/60">
        <h3 id={id} className="text-sm font-semibold text-ink">
          {title}
          {period && <span className="ml-1.5 font-normal text-ink-muted">{period}</span>}
        </h3>
        <button
          type="button"
          onClick={() => navigate(`${REPORT_CENTER_PATH}?tab=${tab}`)}
          className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline cursor-pointer"
        >
          Xem chi tiết <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
      {!block && loading && <p className="px-4 py-6 text-xs text-ink-muted">Đang tải…</p>}
      {block?.error && <p role="alert" className="px-4 py-6 text-xs text-neg">{block.error}</p>}
      {block && !block.error && !block.data && <p className="px-4 py-6 text-xs text-ink-muted">{empty}</p>}
      {block?.data && children(block.data)}
    </section>
  );
}

/** Báo cáo đơn vị trên dashboard của trưởng team: số kỳ mới nhất, chi tiết vẫn ở Trung tâm báo cáo. */
export function DashboardLeaderReports({ reports, loading, onReload }: Props) {
  const debt = reports?.debt.data;
  const disb = reports?.disbursement.data;
  const sheet = reports?.kqkd.data;
  return (
    <section aria-labelledby="leader-reports-title" className="space-y-3">
      <div className="flex items-center gap-2">
        <h2 id="leader-reports-title" className="text-sm font-bold text-ink">Báo cáo đơn vị</h2>
        <button
          type="button"
          onClick={onReload}
          disabled={loading}
          aria-label="Tải lại báo cáo đơn vị"
          className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-surface cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <ReportPanel title="Báo cáo nợ" period={debt ? periodLabel(debt.period) : null} tab="debt" block={reports?.debt} loading={loading} empty="Chưa nạp kỳ báo cáo nợ nào.">
        {d => (
          <>
            <DebtGroupSharesStrip shares={d.shares} />
            {d.worse && d.previousPeriod && (
              <p className="px-4 py-2.5 border-t border-line/60 text-xs text-ink-muted">
                Chuyển nhóm xấu hơn so với {periodLabel(d.previousPeriod)}:{' '}
                <span className={`font-semibold ${d.worse.count > 0 ? 'text-neg' : 'text-ink'}`}>{d.worse.count} KH</span>
                {d.worse.count > 0 && <>, dư nợ <span className="font-semibold tabular-nums text-ink">{money(d.worse.debt)}</span></>}
              </p>
            )}
          </>
        )}
      </ReportPanel>

      <ReportPanel title="Thu nợ giải ngân" period={disb ? periodLabel(disb.period) : null} tab="disbursement" block={reports?.disbursement} loading={loading} empty="Chưa nạp kỳ thu nợ giải ngân nào.">
        {d => (
          <div role="group" aria-label="Số liệu thu nợ giải ngân" className="grid gap-3 p-4 grid-cols-2 lg:grid-cols-4">
            <KpiCard hue="debt" label="Dư nợ đầu kỳ" value={money(d.totals.openingBalance)} />
            <KpiCard hue="pos" label="Giải ngân" value={money(d.totals.disbursed)} subtext={`${d.totals.disbursedLoans} khoản`} />
            <KpiCard hue="warn" label="Thu nợ" value={money(d.totals.collected)} subtext={`${d.totals.settledLoans} khoản tất toán`} />
            <KpiCard hue="accent" label="Dư nợ cuối kỳ" value={money(d.totals.closingBalance)} subtext={`${d.totals.customers} KH`} />
          </div>
        )}
      </ReportPanel>

      <ReportPanel title="Kết quả kinh doanh" period={sheet?.asOf ? `đến ${sheet.asOf}` : null} tab="kqkd" block={reports?.kqkd} loading={loading} empty="Chưa có số liệu kết quả kinh doanh.">
        {k => <BusinessResultTable sheet={k.sheet} editing={false} onEdit={() => {}} />}
      </ReportPanel>
    </section>
  );
}
