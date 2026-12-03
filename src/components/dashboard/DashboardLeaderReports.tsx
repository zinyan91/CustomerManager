import type { ReactNode } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PANEL } from '../../lib/uiClasses';
import { periodLabel } from '../../lib/debtReport/transitions';
import type { Block, LeaderReports } from '../../hooks/useLeaderReports';
import { useBusinessResultSheet } from '../../hooks/useBusinessResultSheet';
import { BusinessResultWorkspace } from '../reports/BusinessResultWorkspace';
import { DashboardDebtConsole } from './DashboardDebtConsole';
import { DashboardDisbursementConsole } from './DashboardDisbursementConsole';

interface Props {
  reports: LeaderReports | null;
  loading: boolean;
  onReload: () => void;
}

// Đường thật của Trung tâm báo cáo; đường cũ /tools/reports chuyển hướng và làm mất ?tab=
const REPORT_CENTER_PATH = '/hub/reports';

/** Khung một báo cáo: tiêu đề kèm kỳ, nút xem chi tiết mở đúng tab ở Trung tâm báo cáo. */
function ReportFrame({ title, period, tab, children }: { title: string; period: string | null; tab: string; children: ReactNode }) {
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
      {children}
    </section>
  );
}

/** Khung báo cáo nạp qua useLeaderReports: đang tải, lỗi, chưa có kỳ nào, hoặc nội dung. */
function ReportPanel<T>({ block, loading, empty, children, ...frame }: {
  title: string;
  period: string | null;
  tab: string;
  block: Block<T> | undefined;
  loading: boolean;
  empty: string;
  children: (data: T) => ReactNode;
}) {
  return (
    <ReportFrame {...frame}>
      {!block && loading && <p className="px-4 py-6 text-xs text-ink-muted">Đang tải…</p>}
      {block?.error && <p role="alert" className="px-4 py-6 text-xs text-neg">{block.error}</p>}
      {block && !block.error && !block.data && <p className="px-4 py-6 text-xs text-ink-muted">{empty}</p>}
      {block?.data && children(block.data)}
    </ReportFrame>
  );
}

/** Bảng Kết quả kinh doanh sửa được ngay trên dashboard, cùng quyền sửa và cách lưu với Trung tâm báo cáo. */
function BusinessResultPanel() {
  const ctrl = useBusinessResultSheet();
  return (
    <ReportFrame title="Kết quả kinh doanh" period={null} tab="kqkd">
      <BusinessResultWorkspace ctrl={ctrl} />
    </ReportFrame>
  );
}

/** Báo cáo đơn vị trên dashboard của trưởng team: lọc khách hàng nợ, thu nợ giải ngân và sửa kết quả kinh doanh tại chỗ. */
export function DashboardLeaderReports({ reports, loading, onReload }: Props) {
  const debt = reports?.debt.data;
  const disb = reports?.disbursement.data;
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
        {d => <DashboardDebtConsole data={d} />}
      </ReportPanel>

      <ReportPanel title="Thu nợ giải ngân" period={disb ? periodLabel(disb.period) : null} tab="disbursement" block={reports?.disbursement} loading={loading} empty="Chưa nạp kỳ thu nợ giải ngân nào.">
        {d => <DashboardDisbursementConsole data={d} officers={reports?.officers ?? {}} />}
      </ReportPanel>

      <BusinessResultPanel />
    </section>
  );
}
