import { useCallback } from 'react';
import { todayIso } from '../lib/utils';
import { recalculateSchedules } from '../lib/loanMath';
import { buildRateAdjustmentContractUpdate } from '../lib/rateResolution';
import { type KunnSavePlan } from '../lib/kunnSavePlan';
import type { useCustomerPortfolio } from './useCustomerPortfolio';
import type { useKunnForm } from './useKunnForm';

interface Options {
  persistSchedule: (plan: KunnSavePlan) => Promise<void>;
  portfolio: ReturnType<typeof useCustomerPortfolio>;
  setLoading: (loading: boolean) => void;
  showNotify: (type: 'success' | 'error', message: string) => void;
  editor: ReturnType<typeof useKunnForm>;
}

export function useRateAdjustment(options: Options) {
  const { portfolio: { selectedContract, schedules }, setLoading, showNotify, editor, persistSchedule } = options;
  const {
    setRateHistory, newAdjDate, setNewAdjDate,
    newAdjBaseRate, setNewAdjBaseRate, newAdjMargin, setNewAdjMargin,
    newAdjPenalty, setNewAdjPenalty, newAdjReason, setNewAdjReason,
  } = editor;

  const handleRateAdjSave = useCallback(async () => {
    if (!selectedContract) return;
    const effectiveDate = newAdjDate || todayIso();
    const built = buildRateAdjustmentContractUpdate({
      contract: selectedContract,
      effectiveDate,
      baseRateInput: newAdjBaseRate,
      marginInput: newAdjMargin,
      penaltyInput: newAdjPenalty,
      reason: newAdjReason,
    });
    if (!built.ok) {
      showNotify('error', built.error);
      return;
    }

    try {
      setLoading(true);
      await persistSchedule({
        previous: selectedContract, contract: built.updatedContract, before: schedules,
        changes: recalculateSchedules(schedules, built.updatedContract), remove: [],
      });

      setRateHistory(built.nextHistory);

      setNewAdjDate('');
      setNewAdjBaseRate('');
      setNewAdjMargin('');
      setNewAdjPenalty('');
      setNewAdjReason('');
      showNotify('success', `Đã áp dụng quyết định điều chỉnh lãi suất từ ngày ${effectiveDate}`);
    } catch (err: any) {
      showNotify('error', err.message || 'Không thể lưu quyết định điều chỉnh lãi suất.');
    } finally {
      setLoading(false);
    }
  }, [setLoading, selectedContract, newAdjBaseRate, newAdjMargin, newAdjPenalty, newAdjDate, newAdjReason, setRateHistory, setNewAdjBaseRate, setNewAdjMargin, setNewAdjDate, setNewAdjPenalty, setNewAdjReason, schedules, persistSchedule, showNotify]);

  return handleRateAdjSave;
}
