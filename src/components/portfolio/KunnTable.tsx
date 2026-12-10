import React from 'react';
import { Receipt, ChevronRight, Calendar } from 'lucide-react';
import type { CreditContract, LoanContract, RepaymentSchedule } from '../../types';
import { fmtMoney, fmtRate, fmtDate } from '../../lib/utils';
import { getEffectiveActiveRate } from '../../lib/rateResolution';
import { kunnPrincipal } from '../../lib/loanMath';
import { loanMethodOfKunn } from '../../lib/creditContract';
import { filterChipClass } from '../reports/segmentClass';

const DEBT_GROUP_COLORS: Record<number, string> = {
  1: 'bg-pos-soft text-g1 border border-g1/30',
  2: 'bg-warn-soft text-g2 border border-g2/30',
  3: 'bg-neg-soft text-g3 border border-g3/30',
  4: 'bg-neg-soft text-g4 border border-g4/30',
  5: 'bg-neg-soft text-g5 border border-g5/30 font-extrabold',
};

const DEBT_GROUP_LABELS: Record<number, string> = {
  1: 'Nhóm 1 (Đủ tiêu chuẩn)',
  2: 'Nhóm 2 (Cần chú ý)',
  3: 'Nhóm 3 (Dưới tiêu chuẩn)',
  4: 'Nhóm 4 (Nghi ngờ)',
  5: 'Nhóm 5 (Có khả năng mất vốn)',
};

interface KunnTableProps {
  filteredContracts: LoanContract[];
  creditContracts?: CreditContract[];
  selectedContract: LoanContract | null;
  handleSelectContract: (c: LoanContract) => void;
  allSchedulesMap: Record<number, RepaymentSchedule[]>;
  getAutoDebtGroupInfo: (schs?: RepaymentSchedule[]) => { debtGroup: number; maxOverdueDays: number };
  getMasterHdtdNumber: (c: LoanContract) => string;
  isSettled?: (c: LoanContract) => boolean;
  getEffectiveBalanceForContract: (c: LoanContract) => number;
  settledCount?: number;
  hiddenCount?: number;
  showSettled?: boolean;
  onToggleShowSettled?: (v: boolean) => void;
  onOpenSchedule?: (c: LoanContract) => void;
  loadError?: string | null;
  schedulesLoadError?: string | null;
}

export const KunnTable: React.FC<KunnTableProps> = ({
  filteredContracts,
  creditContracts = [],
  selectedContract,
  handleSelectContract,
  allSchedulesMap,
  getAutoDebtGroupInfo,
  getMasterHdtdNumber,
  isSettled,
  getEffectiveBalanceForContract,
  settledCount = 0,
  hiddenCount = 0,
  showSettled = true,
  onToggleShowSettled,
  onOpenSchedule,
  loadError = null,
  schedulesLoadError = null,
}) => {
  const rows = filteredContracts;
  const hasActions = Boolean(onOpenSchedule);
  const totalCols = hasActions ? 10 : 9;
  const totalPrincipal = rows.reduce((sum, c) => sum + kunnPrincipal(c), 0);
  const totalOutstanding = rows.reduce((sum, c) => sum + getEffectiveBalanceForContract(c), 0);

  return (
    <div data-workspace-panel className="overflow-hidden border-b border-line bg-panel">
      <div className="p-3.5 sm:p-4 border-b border-line/60 flex flex-wrap items-center justify-between gap-3 bg-panel-muted">
        <span className="font-bold flex items-center space-x-2 text-xs text-ink">
          <div className="p-1.5 rounded-lg bg-warn-soft text-warn shrink-0 shadow-2xs">
            <Receipt className="w-4 h-4" />
          </div>
          <span className="uppercase tracking-wider text-[11px]">DANH SÁCH GIẤY NHẬN NỢ (KUNN) — {rows.length} KHOẢN VAY</span>
        </span>
        {settledCount > 0 && onToggleShowSettled && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleShowSettled(false)}
              aria-pressed={!showSettled}
              className={filterChipClass(!showSettled)}
            >
              Đang vay
            </button>
            <button
              type="button"
              onClick={() => onToggleShowSettled(true)}
              aria-pressed={showSettled}
              className={filterChipClass(showSettled)}
            >
              Tất cả
            </button>
          </div>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse font-app">
          <thead className="sticky top-0 z-10 bg-panel-muted border-b border-line text-[11px] font-semibold text-ink-muted">
            <tr>
              <th className="px-4 py-3.5 whitespace-nowrap">Số KUNN (GNN)</th>
              <th className="px-4 py-3.5 whitespace-nowrap">Số HĐTD gốc</th>
              <th className="px-4 py-3.5 whitespace-nowrap text-right">Số tiền nhận nợ</th>
              <th className="px-4 py-3.5 whitespace-nowrap text-right">Dư nợ hiện hữu</th>
              <th className="px-4 py-3.5 whitespace-nowrap">Lãi suất áp dụng</th>
              <th className="px-4 py-3.5 whitespace-nowrap text-center">Ngày giải ngân</th>
              <th className="px-4 py-3.5 whitespace-nowrap text-center">Ngày kết thúc</th>
              <th className="px-4 py-3.5 whitespace-nowrap">Phương thức vay</th>
              <th className="px-4 py-3.5 whitespace-nowrap text-center">Nhóm nợ</th>
              {hasActions && <th className="px-4 py-3.5 whitespace-nowrap text-right">Thao tác</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/40">
            {!loadError && schedulesLoadError && (
              <tr><td colSpan={totalCols} className="py-3 px-4 text-neg"><span role="alert">{schedulesLoadError}</span></td></tr>
            )}
            {loadError ? (
              <tr><td colSpan={totalCols} className="py-8 px-4 text-neg"><span role="alert">{loadError}</span></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={totalCols} className="text-center p-12 text-ink-faint">
                {hiddenCount > 0
                  ? `${hiddenCount} khoản đã tất toán đang ẩn. Bấm "Tất cả" để xem lại.`
                  : 'Chưa có Giấy Nhận Nợ nào trong bộ lọc HĐTD này. Nhấn "Giải ngân KUNN mới" để nhập khoản vay.'}
              </td></tr>
            ) : (
              <>
                {rows.map(c => {
                  const isSelected = selectedContract?.Id === c.Id;
                  const cSchedules = allSchedulesMap[c.Id] || [];
                  const daTatToan = (isSettled && isSettled(c)) || c.IsSettled === true;
                  const autoDebt = daTatToan ? { debtGroup: 1, maxOverdueDays: 0 } : getAutoDebtGroupInfo(cSchedules);
                  // Nhóm hiệu lực = cao hơn giữa nhóm lưu và nhóm tự tính từ ngày quá hạn.
                  // Không hạ tụt nhóm banker chủ động nâng khi chỉ quá hạn nhẹ.
                  const effectiveDg = daTatToan ? 1 : Math.max(c.DebtGroup ?? 1, autoDebt.debtGroup);
                  const masterNo = getMasterHdtdNumber(c);
                  const bal = getEffectiveBalanceForContract(c);
                  return (
                    <tr key={c.Id}
                      onClick={() => handleSelectContract(c)}
                      className={`cursor-pointer transition-colors duration-150 ${isSelected
                        ? 'bg-accent-soft/70 border-l-2 border-l-accent font-semibold'
                        : 'hover:bg-accent/[0.04]'
                      }`}>
                      <td className="px-4 py-3.5 font-mono text-accent font-semibold whitespace-nowrap">
                        <div className="flex items-center space-x-1.5">
                          {isSelected && <ChevronRight className="w-3.5 h-3.5 text-accent" />}
                          <span>{c.ContractNumber}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-ink-muted whitespace-nowrap text-[11px]">
                        {masterNo}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-ink whitespace-nowrap">
                        {fmtMoney(kunnPrincipal(c))}
                      </td>
                      <td className={`px-4 py-3.5 text-right font-mono whitespace-nowrap ${bal > 0 ? 'text-warn font-bold' : 'text-ink-faint'}`}>
                        {fmtMoney(bal)}
                      </td>
                      <td className="px-4 py-3.5 text-accent font-mono whitespace-nowrap">{fmtRate(getEffectiveActiveRate(c))}</td>
                      <td className="px-4 py-3.5 text-center font-mono text-ink-faint whitespace-nowrap">{fmtDate(c.DisbursementDate || c.ContractStartDate)}</td>
                      <td className="px-4 py-3.5 text-center font-mono text-ink-faint whitespace-nowrap">{fmtDate(c.KunnDueDate || c.ContractEndDate)}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-surface border border-line/70 text-ink-muted shadow-2xs">
                          {loanMethodOfKunn(c, creditContracts)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-center">
                        {isSettled && isSettled(c) ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-pos-soft text-pos border border-pos/30 shadow-2xs">
                            ✓ ĐÃ TẤT TOÁN{c.SettledDate ? ` · ${fmtDate(c.SettledDate)}` : ''}
                          </span>
                        ) : (
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-2xs ${DEBT_GROUP_COLORS[effectiveDg]}`}>
                            {DEBT_GROUP_LABELS[effectiveDg]}
                            {autoDebt.maxOverdueDays > 0 && (
                              <span className="ml-1 text-[9px] font-mono opacity-90">({autoDebt.maxOverdueDays}d quá hạn)</span>
                            )}
                          </span>
                        )}
                      </td>
                      {onOpenSchedule && (
                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenSchedule(c);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--r-control)] border border-line bg-surface text-ink-muted hover:text-accent hover:border-accent/50 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            <span>Xem lịch</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
                <tr className="bg-panel-muted font-bold border-t border-line">
                  <td colSpan={2} className="px-4 py-3 text-ink whitespace-nowrap">TỔNG CỘNG</td>
                  <td className="px-4 py-3 text-right font-mono text-ink whitespace-nowrap">{fmtMoney(totalPrincipal)}</td>
                  <td className={`px-4 py-3 text-right font-mono whitespace-nowrap ${totalOutstanding > 0 ? 'text-warn' : 'text-ink-faint'}`}>
                    {fmtMoney(totalOutstanding)}
                  </td>
                  <td colSpan={hasActions ? 6 : 5} />
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
