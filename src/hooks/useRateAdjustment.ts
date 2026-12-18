import { useCallback } from 'react';
import { todayIso } from '../lib/utils';
import { recalculateSchedules } from '../lib/loanMath';
import type { LoanContract, RateAdjustmentHistoryItem } from '../types';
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
    const base = parseFloat(newAdjBaseRate);
    const margin = parseFloat(newAdjMargin);
    if (isNaN(base) || isNaN(margin)) {
      showNotify('error', 'Lãi suất cơ sở và Biên độ không hợp lệ.');
      return;
    }
    const penalty = parseFloat(newAdjPenalty) || 0;
    const effectiveDate = newAdjDate || todayIso();

    const newItem: RateAdjustmentHistoryItem = {
      id: `adj-${Date.now()}`,
      effectiveDate,
      ratePercent: base + margin,
      baseRatePercent: base,
      marginPercent: margin,
      penaltyPercent: penalty,
      reason: newAdjReason.trim() || 'Điều chỉnh định kỳ',
    };

    const currentHistory = Array.isArray(selectedContract.RateHistory)
      ? selectedContract.RateHistory
      : [];
    const nextHistory = [...currentHistory, newItem];
    try {
      setLoading(true);
      const updatedContract: LoanContract = {
        ...selectedContract,
        RateHistory: nextHistory,
        BaseRate: base / 100,
        MarginRate: margin / 100,
        PenaltySurcharge: penalty,
      };

      await persistSchedule({
        previous: selectedContract, contract: updatedContract, before: schedules,
        changes: recalculateSchedules(schedules, updatedContract), remove: [],
      });

      setRateHistory(nextHistory);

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
