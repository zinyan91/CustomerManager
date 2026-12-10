import { disbursementPeriodLabel } from '../../lib/disbursementReport/periodLabel';
import type { ReactNode } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PANEL } from '../../lib/uiClasses';
import { reportCenterTabPath } from '../../lib/routes';
import type { Block, LeaderReports } from '../../hooks/useLeaderReports';
import { useBusinessResultSheet, type BusinessResultController } from '../../hooks/useBusinessResultSheet';
import { useBusinessResultColumnVisibility } from '../../hooks/useBusinessResultColumnVisibility';
import { BusinessResultWorkspace } from '../reports/BusinessResultWorkspace';
import { DashboardDisbursementConsole } from './DashboardDisbursementConsole';
import { BusinessResultChart } from './BusinessResultChart';
import { DebtReportMetadata } from './DebtReportMetadata';
import { BusinessResultGapChart } from './BusinessResultGapChart';

interface Props {
  reports: LeaderReports | null;
  loading: boolean;
  onReload: () => void;
  /** Khung cơ cấu dư nợ (phương thức vay, nhóm nợ), đặt trước chi tiết từng báo cáo. */
  structure?: ReactNode;
  department?: boolean;
  showReportLink?: boolean;
}

/** Khung một báo cáo: tiêu đề kèm kỳ, nút xem chi tiết mở đúng tab ở Trung tâm báo cáo. */
function ReportFrame({ title, period, tab, children, showReportLink = true, borderToneClass = '' }: {
  title: string;
  period: string | null;
  tab: string;
  children: ReactNode;
  showReportLink?: boolean;
  borderToneClass?: string;
}) {
  const navigate = useNavigate();
  const id = `leader-report-${tab}`;
  return (
    <section aria-labelledby={id} className={`${PANEL} ${borderToneClass} overflow-hidden min-w-0`}>
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-line/60">
        <h3 id={id} className="text-sm font-semibold text-ink">
          {title}
          {period && <span className="ml-1.5 font-normal text-ink-muted">{period}</span>}
        </h3>
        {showReportLink && <button
          type="button"
          onClick={() => navigate(reportCenterTabPath(tab))}
          className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline cursor-pointer"
        >
          Xem chi tiết <ArrowRight className="w-3.5 h-3.5" />
        </button>}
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
  showReportLink?: boolean;
  borderToneClass?: string;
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
export function DashboardBusinessResultPanel({ ctrl, chart = false, showReportLink }: { ctrl: BusinessResultController; chart?: boolean; showReportLink: boolean }) {
  const { hiddenColumns } = useBusinessResultColumnVisibility();
  return (
    <ReportFrame title="Kết quả kinh doanh" period={null} tab="kqkd" showReportLink={showReportLink} borderToneClass="border-t-2 border-t-accent">
      <BusinessResultWorkspace ctrl={ctrl} dashboard />
      {chart && ctrl.sheet && (
        <div className="grid min-w-0 border-t border-line lg:grid-cols-2 lg:divide-x lg:divide-line">
          <BusinessResultGapChart sheet={ctrl.sheet} hiddenColumns={hiddenColumns} />
          <BusinessResultChart sheet={ctrl.sheet} hiddenColumns={hiddenColumns} />
        </div>
      )}
    </ReportFrame>
  );
}

function LeaderBusinessResultPanel({ showReportLink }: { showReportLink: boolean }) {
  const ctrl = useBusinessResultSheet();
  return <DashboardBusinessResultPanel ctrl={ctrl} showReportLink={showReportLink} />;
}

/** Báo cáo đơn vị trên dashboard của trưởng team: cơ cấu dư nợ, thu nợ giải ngân và sửa kết quả kinh doanh tại chỗ. */
export function DashboardLeaderReports({ reports, loading, onReload, structure, department = false, showReportLink = true }: Props) {
  const disb = reports?.disbursement.data;
  const content = (
    <>
      {!department && (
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
      )}

      {structure}

      {!department && reports?.debt.error && <p role="alert" className="text-xs text-neg">Báo cáo nợ: {reports.debt.error}</p>}

      <ReportPanel title="Thu nợ giải ngân" period={!department && disb ? disbursementPeriodLabel(disb.period) : null} tab="disbursement" block={reports?.disbursement} loading={loading} empty="Chưa nạp kỳ thu nợ giải ngân nào." showReportLink={showReportLink} borderToneClass="border-t-2 border-t-pos">
        {d => <>
          {department && <div className="px-4 pt-3"><DebtReportMetadata period={d.period} /></div>}
          <DashboardDisbursementConsole data={d} officers={reports?.officers ?? {}} namesOnly={department} />
        </>}
      </ReportPanel>

      {!department && <LeaderBusinessResultPanel showReportLink={showReportLink} />}
    </>
  );

  if (department) {
    return <div className="space-y-3">{content}</div>;
  }

  return (
    <section aria-labelledby="leader-reports-title" className="space-y-3">
      {content}
    </section>
  );
}
