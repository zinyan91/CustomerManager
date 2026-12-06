import React, { lazy, Suspense } from 'react';
import { UI } from '../../lib/uiClasses';
import { Loader2 } from 'lucide-react';
import { useCalculatorController } from '../../hooks/useCalculatorController';
const CurrencyConversionCalc = lazy(() => import('../calculator/CurrencyConversionCalc').then(m => ({ default: m.CurrencyConversionCalc })));

const Tool1LoanScheduleCalc = lazy(() => import('../calculator/Tool1LoanScheduleCalc').then(m => ({ default: m.Tool1LoanScheduleCalc })));
const Tool2StkSingleCalc = lazy(() => import('../calculator/Tool2StkSingleCalc').then(m => ({ default: m.Tool2StkSingleCalc })));
const Tool3StkMultiCycleCalc = lazy(() => import('../calculator/Tool3StkMultiCycleCalc').then(m => ({ default: m.Tool3StkMultiCycleCalc })));
const Tool4RateReductionCalc = lazy(() => import('../calculator/Tool4RateReductionCalc').then(m => ({ default: m.Tool4RateReductionCalc })));
const Tool5CreditCapacityCalc = lazy(() => import('../calculator/Tool5CreditCapacityCalc').then(m => ({ default: m.Tool5CreditCapacityCalc })));
const Tool6PrepaymentAnalysisCalc = lazy(() => import('../calculator/Tool6PrepaymentAnalysisCalc').then(m => ({ default: m.Tool6PrepaymentAnalysisCalc })));
const Tool10SettlementEstimateCalc = lazy(() => import('../calculator/Tool10SettlementEstimateCalc').then(m => ({ default: m.Tool10SettlementEstimateCalc })));
const Tool7RepaymentMethodCompareCalc = lazy(() => import('../calculator/Tool7RepaymentMethodCompareCalc').then(m => ({ default: m.Tool7RepaymentMethodCompareCalc })));
const Tool8InterestRateConversionCalc = lazy(() => import('../calculator/Tool8InterestRateConversionCalc').then(m => ({ default: m.Tool8InterestRateConversionCalc })));
const Tool9OverduePenaltyCalc = lazy(() => import('../calculator/Tool9OverduePenaltyCalc').then(m => ({ default: m.Tool9OverduePenaltyCalc })));
const SavingsDepositCalc = lazy(() => import('../calculator/SavingsDepositCalc').then(m => ({ default: m.SavingsDepositCalc })));
const SavingsOffersCalc = lazy(() => import('../calculator/SavingsOffersCalc').then(m => ({ default: m.SavingsOffersCalc })));

const ToolFallback = () => (
  <div data-workspace-panel className="flex items-center justify-center p-12 text-ink-muted bg-panel-muted/40 rounded-xl border border-line">
    <Loader2 className="w-5 h-5 animate-spin text-accent mr-2" />
    <span className="text-xs">Đang tải công cụ tính toán...</span>
  </div>
);

export const CalculatorView: React.FC = () => {
  const styles = UI;
  const {
    activeCategory,
    activeTool,
    setActiveTool,
    currentCategory,
    handleSelectCategory,
    categories,
  } = useCalculatorController();

  return (
    <div data-workspace-page className="space-y-0 text-xs transition-colors duration-200 font-app">
      {/* Điều hướng công cụ tính toán */}
      <div data-workspace-panel className="border-b border-line bg-panel overflow-hidden">
        {/* Nhóm công cụ (Tầng trên) */}
        <div className="px-3 py-2.5 sm:px-4 bg-surface flex flex-wrap items-center gap-2 border-b border-line">
          {categories.map(({ id, label, icon: Icon, tools }) => {
            const isActive = activeCategory === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleSelectCategory(id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-[var(--r-control)] text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-accent text-accent-ink'
                    : 'bg-panel border border-line text-ink-muted hover:text-ink hover:border-accent/50'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-accent-ink' : 'text-accent'}`} aria-hidden="true" />
                <span>{label}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                  isActive ? 'bg-accent-ink/20 text-accent-ink' : 'bg-accent-soft text-accent'
                }`}>
                  {tools.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Công cụ con (Tầng dưới) */}
        <div className="px-3 py-2 sm:px-4 bg-panel flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {currentCategory.tools.map(({ id, label, icon: Icon }) => {
            const isToolActive = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isToolActive}
                onClick={() => setActiveTool(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--r-control)] text-xs whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  isToolActive
                    ? 'bg-accent-soft border border-accent/40 text-accent font-semibold'
                    : 'text-ink-muted border border-transparent hover:bg-surface hover:text-ink'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isToolActive ? 'text-accent' : 'text-ink-faint'}`} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Calculator Render Area */}
      <Suspense fallback={<ToolFallback />}>
        {activeTool === 'loan' && <Tool1LoanScheduleCalc styles={styles} />}
        {activeTool === 'stk_single' && <Tool2StkSingleCalc styles={styles} />}
        {activeTool === 'stk_multi' && <Tool3StkMultiCycleCalc styles={styles} />}
        {activeTool === 'rate_reduction' && <Tool4RateReductionCalc styles={styles} />}
        {activeTool === 'credit_capacity' && <Tool5CreditCapacityCalc styles={styles} />}
        {activeTool === 'prepayment_analysis' && <Tool6PrepaymentAnalysisCalc styles={styles} />}
        {activeTool === 'settlement_estimate' && <Tool10SettlementEstimateCalc styles={styles} />}
        {activeTool === 'repayment_compare' && <Tool7RepaymentMethodCompareCalc styles={styles} />}
        {activeTool === 'rate_conversion' && <Tool8InterestRateConversionCalc styles={styles} />}
        {activeTool === 'overdue_penalty' && <Tool9OverduePenaltyCalc styles={styles} />}
        {activeTool === 'deposit_interest' && <SavingsOffersCalc />}
        {activeTool === 'deposit_compare' && <SavingsDepositCalc compare />}
        {activeTool === 'currency_conversion' && <CurrencyConversionCalc />}
      </Suspense>
    </div>
  );
};
