import React from 'react';
import { Plus, Landmark } from 'lucide-react';
import { fmtMoney } from '../../lib/utils';

interface CustomerSummaryHeaderProps {
  selectedMasterFilter: string;
  totalCreditLimit: number;
  outstanding: number;
  available: number;
  canDisburse?: boolean;
  handleNewContract: () => void;
  children?: React.ReactNode;
}

export const CustomerSummaryHeader: React.FC<CustomerSummaryHeaderProps> = ({
  selectedMasterFilter,
  totalCreditLimit,
  outstanding,
  available,
  canDisburse = true,
  handleNewContract,
  children,
}) => {
  const limitLabel = selectedMasterFilter === 'ALL' ? 'Tổng mức cấp (Tất cả)' : 'Mức cấp HĐTD';
  const availTone = available > 0 ? 'pos' : 'neg';

  return (
    <div data-workspace-panel className="p-4 border-b border-line bg-panel space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 min-w-0">
          <div data-metric-tone="accent" className="workspace-kpi-card px-3.5 py-2.5 min-w-0 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent-soft text-accent shrink-0">
              <Landmark className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-ink-muted truncate">{limitLabel}</div>
              <div className="text-accent font-mono font-bold text-sm sm:text-base whitespace-nowrap">
                {fmtMoney(totalCreditLimit)}
              </div>
            </div>
          </div>

          <div data-metric-tone="warn" className="workspace-kpi-card px-3.5 py-2.5 min-w-0">
            <div className="text-[11px] font-semibold text-ink-muted truncate">Dư nợ hiện hành</div>
            <div className="text-warn font-mono font-bold text-sm sm:text-base whitespace-nowrap mt-0.5">
              {fmtMoney(outstanding)}
            </div>
          </div>

          <div data-metric-tone={availTone} className="workspace-kpi-card px-3.5 py-2.5 min-w-0">
            <div className="text-[11px] font-semibold text-ink-muted truncate">Hạn mức khả dụng</div>
            <div className={`font-mono font-bold text-sm sm:text-base whitespace-nowrap mt-0.5 ${available > 0 ? 'text-pos' : 'text-neg'}`}>
              {fmtMoney(available)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleNewContract}
          disabled={!canDisburse}
          className={`flex items-center space-x-2 font-bold px-4 py-2.5 rounded-xl transition-all text-xs cursor-pointer shadow-xs shrink-0 ${
            canDisburse
              ? 'bg-accent hover:opacity-90 text-accent-ink'
              : 'bg-panel-muted border border-line text-ink-faint cursor-not-allowed opacity-60'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>Giải ngân KUNN mới</span>
        </button>
      </div>

      {children && (
        <div className="pt-3.5 border-t border-line/60">
          {children}
        </div>
      )}
    </div>
  );
};

