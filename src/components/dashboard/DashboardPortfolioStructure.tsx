import { Link } from 'react-router';
import React from 'react';
import { ArrowRight, FileText, ShieldAlert } from 'lucide-react';
import type { DebtGroupStat, LoanMethodStat } from '../../lib/dashboard/portfolioStructure';
import { DEBT_GROUP_COLOR, DEBT_GROUP_TEXT, PANEL } from '../../lib/uiClasses';

interface DashboardPortfolioStructureProps {
  cardBg: string;
  loanMethodStats: LoanMethodStat[];
  debtGroupStats: DebtGroupStat[];
  formatMoney: (val: number) => string;
  /** Ghi chú góc phải của hai khung; trưởng team ghi báo cáo và kỳ lấy số. */
  methodNote?: string;
  groupNote?: string;
  /** Đơn vị đếm ở khung nhóm nợ: hợp đồng (số liệu cá nhân) hoặc khách hàng (báo cáo nợ). */
  groupCountUnit?: string;
  department?: boolean;
  detailPath?: string;
  /** Có thì ghi chú khung nhóm nợ thành liên kết xem chi tiết (trưởng team: mở Báo cáo nợ ở Trung tâm báo cáo). */
  onGroupDetail?: () => void;
}

const debtOf = (stats: { amount: number; isGrantedLimit?: boolean }[]) =>
  stats.reduce((sum, s) => sum + (s.isGrantedLimit ? 0 : s.amount), 0);

const EMPTY = <p className="text-xs text-ink-muted">Chưa có số liệu.</p>;
const METHOD_BAR_COLORS = ['bg-accent', 'bg-kpi-cust', 'bg-kpi-collateral', 'bg-kpi-card'] as const;

function groupBadgeClass(group: number): string {
  if (group === 1) return 'bg-pos-soft text-pos';
  if (group === 2) return 'bg-warn-soft text-warn';
  return 'bg-neg-soft text-neg';
}

export const DashboardPortfolioStructure: React.FC<DashboardPortfolioStructureProps> = ({
  cardBg,
  loanMethodStats,
  debtGroupStats,
  formatMoney,
  methodNote,
  groupNote,
  groupCountUnit = 'HĐ',
  department,
  detailPath,
  onGroupDetail,
}) => {
  const methodTotal = debtOf(loanMethodStats);
  const groupTotal = debtOf(debtGroupStats);
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Cột 1: Dư nợ theo phương thức vay */}
      <div className={`${PANEL} ${cardBg} border-t-2 border-t-accent p-4 sm:p-5 space-y-4 relative`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-2 border-b border-line/50">
          <div className="text-xs font-bold text-accent tracking-tight flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
              <FileText className="w-3.5 h-3.5" />
            </span>
            {detailPath ? <Link className="after:absolute after:inset-0 hover:underline" to={detailPath}>Dư nợ theo phương thức vay</Link> : <span>Dư nợ theo phương thức vay</span>}
          </div>
          <span className={department ? 'text-xs font-semibold tabular-nums text-ink' : 'text-[11px] font-semibold text-ink-faint'}>
            {department ? `Tổng ${loanMethodStats.length ? formatMoney(methodTotal) : '—'}` : methodNote ?? `${loanMethodStats.length} phương thức`}
          </span>
        </div>
        <div className="space-y-3">
          {loanMethodStats.length === 0 && EMPTY}
          {loanMethodStats.map((item, idx) => {
            const percent = item.isGrantedLimit
              ? 0
              : (methodTotal > 0 ? (item.amount / methodTotal) * 100 : 0);
            const barColor = METHOD_BAR_COLORS[idx % METHOD_BAR_COLORS.length];
            return (
              <div key={item.method} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-xs font-medium">
                  <span className={`min-w-0 text-ink ${department ? '' : 'truncate'}`}>
                    {item.method}{' '}
                    <span className="text-ink-faint text-[11px]">
                      ({item.count} {item.isGrantedLimit ? 'hợp đồng' : 'khoản'})
                    </span>
                    {item.isGrantedLimit && (
                      <span className="text-ink-faint text-[11px]"> · hạn mức cấp</span>
                    )}
                  </span>
                  <span className="font-mono font-bold text-accent shrink-0 whitespace-nowrap">
                    {formatMoney(item.amount)}{' '}
                    {!item.isGrantedLimit && (
                      <span className="text-ink-faint font-normal text-[11px] ml-1">({department ? percent.toFixed(1).replace('.', ',') : percent.toFixed(1)}%)</span>
                    )}
                  </span>
                </div>
                <div className="w-full h-2 bg-panel-muted rounded-full overflow-hidden p-0.5">
                  <div
                    className={`h-full ${barColor} rounded-full transition-all duration-500`}
                    style={{ width: `${Math.min(100, percent)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cột 2: Phân bổ dư nợ theo nhóm nợ */}
      <div className={`${PANEL} ${cardBg} border-t-2 border-t-pos p-4 sm:p-5 space-y-4 relative`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-2 border-b border-line/50">
          <div className="text-xs font-bold text-pos tracking-tight flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-pos-soft text-pos">
              <ShieldAlert className="w-3.5 h-3.5" />
            </span>
            {detailPath ? <Link className="after:absolute after:inset-0 hover:underline" to={detailPath}>Phân bổ dư nợ theo nhóm nợ</Link> : <span>Phân bổ dư nợ theo nhóm nợ</span>}
          </div>
          {onGroupDetail ? (
            <button
              type="button"
              onClick={onGroupDetail}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline cursor-pointer"
            >
              {groupNote ?? 'Xem chi tiết'} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className={department ? 'text-xs font-semibold tabular-nums text-ink' : 'text-[11px] font-semibold text-ink-faint'}>
              {department ? `Tổng ${debtGroupStats.length ? formatMoney(groupTotal) : '—'}` : groupNote ?? 'Phân loại CIC / Nội bộ'}
            </span>
          )}
        </div>
        <div className="space-y-3">
          {debtGroupStats.length === 0 && EMPTY}
          {debtGroupStats.map(item => {
            const percent = groupTotal > 0 ? (item.amount / groupTotal) * 100 : 0;
            const barClass = DEBT_GROUP_COLOR[item.group] ?? 'bg-ink-muted';
            const textClass = DEBT_GROUP_TEXT[item.group] ?? 'text-ink-muted';

            return (
              <div key={item.group} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-xs font-medium">
                  <span className="min-w-0 truncate flex items-center gap-1.5">
                    {item.group !== 0 && <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${groupBadgeClass(item.group)}`}>
                      N{item.group}
                    </span>}
                    <span className="text-ink font-semibold">{item.group === 0 ? 'Chưa phân nhóm' : `Nhóm ${item.group}`}</span>
                    <span className="text-ink-faint text-[11px]">({item.count} {groupCountUnit})</span>
                  </span>
                  <span className={`font-mono font-bold shrink-0 whitespace-nowrap ${textClass}`}>
                    {formatMoney(item.amount)}{' '}
                    <span className="text-ink-faint font-normal text-[11px] ml-1">({department ? percent.toFixed(1).replace('.', ',') : percent.toFixed(1)}%)</span>
                  </span>
                </div>
                <div className="w-full h-2 bg-panel-muted rounded-full overflow-hidden p-0.5">
                  <div
                    className={`h-full ${barClass} rounded-full transition-all duration-500`}
                    style={{ width: `${Math.min(100, percent)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
