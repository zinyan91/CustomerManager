import { updateStatementItem } from '../../lib/updateStatementItem';
import React from 'react';
import { Printer, CheckCircle2, AlertCircle } from 'lucide-react';
import type { B01bStatement } from '../../types/corporateFinancial';
import { checkB01bBalance } from '../../lib/corporateFinancialFormulas';
import { printStatementHtml } from '../../lib/corporateFinancialExport';
import { formatAccountingDisplay } from '../../lib/accountingNumber';
import { AccountingNumberInput } from './AccountingNumberInput';
import { UI } from '../../lib/uiClasses';

interface B01bBalanceSheetTabProps {
  statement: B01bStatement;
  onChange: (updated: B01bStatement) => void;
}

export const B01bBalanceSheetTab: React.FC<B01bBalanceSheetTabProps> = ({
  statement,
  onChange,
}) => {
  const balanceInfo = checkB01bBalance(statement);
  const tsCurrent = statement.items.find(i => i.code === '200')?.currentPeriod || 0;

  const handleCellChange = (
    id: string,
    field: 'currentPeriod' | 'previousPeriod',
    val: number
  ) => {
    const items = updateStatementItem(statement.items, id, field, val);
    onChange({ ...statement, items });
  };

  const handlePrint = () => {
    printStatementHtml(
      'BÁO CÁO TÌNH HÌNH TÀI CHÍNH',
      'B 01b - DNNVV',
      `Tại ngày 31 tháng 12 năm ${statement.periodYear}`,
      'Số cuối năm',
      'Số đầu năm',
      statement,
      statement.items
    );
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Top action bar and Balance Status */}
      <div data-workspace-panel className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-line/65 bg-surface/80 backdrop-blur-md shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {balanceInfo.isBalancedCurrent && balanceInfo.isBalancedPrevious ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Cân đối khớp (Tổng tài sản = Tổng nguồn vốn: {tsCurrent.toLocaleString('vi-VN')} đ)</span>
            </div>
          ) : (
            <>
              {!balanceInfo.isBalancedCurrent && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    Số cuối năm chưa cân đối: Lệch {Math.abs(balanceInfo.diffCurrent).toLocaleString('vi-VN')} VNĐ
                    {balanceInfo.diffCurrent > 0 ? ' (Tài sản > Nguồn vốn)' : ' (Tài sản < Nguồn vốn)'}
                  </span>
                </div>
              )}
              {!balanceInfo.isBalancedPrevious && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    Số đầu năm chưa cân đối: Lệch {Math.abs(balanceInfo.diffPrevious).toLocaleString('vi-VN')} VNĐ
                    {balanceInfo.diffPrevious > 0 ? ' (Tài sản > Nguồn vốn)' : ' (Tài sản < Nguồn vốn)'}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-panel hover:bg-surface text-ink text-xs font-medium cursor-pointer shadow-2xs transition-all"
          >
            <Printer className="w-3.5 h-3.5 text-accent" />
            <span>In / PDF Mẫu B01b</span>
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div data-workspace-panel className="overflow-x-auto rounded-xl border border-line/65 bg-surface/90 shadow-xs">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-panel/90 border-b border-line text-ink font-bold">
              <th className="p-2.5 text-left w-[42%]">Chỉ tiêu (Theo TT 133/2016/TT-BTC)</th>
              <th className="p-2.5 text-center w-[8%]">Mã số</th>
              <th className="p-2.5 text-center w-[10%]">Thuyết minh</th>
              <th className="p-2.5 text-right w-[20%]">Số cuối năm ({statement.periodYear})</th>
              <th className="p-2.5 text-right w-[20%]">Số đầu năm ({statement.periodYear - 1})</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/40">
            {statement.items.map(it => {
              const isBold = it.isHeader || it.isFormula;
              const isTotalRow = it.code === '200' || it.code === '500';
              const indentPadding = (it.indent || 0) * 16;

              return (
                <tr
                  key={it.id}
                  className={`hover:bg-accent-soft/30 transition-colors ${
                    isTotalRow
                      ? 'bg-accent/10 font-extrabold text-accent'
                      : it.isHeader
                      ? 'bg-surface font-bold text-ink'
                      : it.isFormula
                      ? 'bg-surface/50 font-semibold text-ink'
                      : 'text-ink-muted'
                  }`}
                >
                  {/* Name */}
                  <td className="p-2" style={{ paddingLeft: `${indentPadding + 8}px` }}>
                    <span className={isBold ? 'text-ink font-bold' : 'text-ink'}>
                      {it.name}
                    </span>
                  </td>

                  {/* Code */}
                  <td className="p-2 text-center font-mono font-medium text-ink-muted">
                    {it.code}
                  </td>

                  {/* Note */}
                  <td className="p-2 text-center text-ink-muted text-[11px]">
                    {it.note || '-'}
                  </td>

                  <td className="p-1.5 text-right">
                    {it.isFormula || it.isHeader ? (
                      <div className="px-2 py-1 font-mono font-bold text-ink">
                        {formatAccountingDisplay(it.currentPeriod)}
                      </div>
                    ) : (
                      <AccountingNumberInput
                        value={it.currentPeriod}
                        onChange={val => handleCellChange(it.id, 'currentPeriod', val)}
                        className={`w-full text-right p-1 text-xs font-mono rounded border ${UI.inputStyle} transition-all focus:border-accent`}
                      />
                    )}
                  </td>

                  <td className="p-1.5 text-right">
                    {it.isFormula || it.isHeader ? (
                      <div className="px-2 py-1 font-mono font-bold text-ink">
                        {formatAccountingDisplay(it.previousPeriod)}
                      </div>
                    ) : (
                      <AccountingNumberInput
                        value={it.previousPeriod}
                        onChange={val => handleCellChange(it.id, 'previousPeriod', val)}
                        className={`w-full text-right p-1 text-xs font-mono rounded border ${UI.inputStyle} transition-all focus:border-accent`}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
