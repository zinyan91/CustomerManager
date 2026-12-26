import { useCallback } from 'react';
import { saveKunnBundleAPI, fetchRepaymentSchedulesAPI } from '../lib/api';
import { todayIso } from '../lib/utils';
import { recalculateSchedules, redateSchedules, getAutoDebtGroupInfo, maturityDateOf } from '../lib/loanMath';
import { regenerateKunnRows, type KunnSavePlan } from '../lib/kunnSavePlan';
import type { useCustomerPortfolio } from './useCustomerPortfolio';
import type { useKunnForm } from './useKunnForm';
import { useRateAdjustment } from './useRateAdjustment';

interface Options {
  portfolio: ReturnType<typeof useCustomerPortfolio>;
  setLoading: (loading: boolean) => void;
  showNotify: (type: 'success' | 'error', message: string) => void;
  editor: ReturnType<typeof useKunnForm>;
}

export function useRepaymentSchedule(options: Options) {
  const {
    portfolio, setLoading, showNotify,
  } = options;
  const {
    setContracts, selectedContract, setSelectedContract, schedules,
    setSchedules, setAllSchedulesMap,
  } = portfolio;
  const persistSchedule = useCallback(async (plan: KunnSavePlan) => {
    const { contract, schedules: rows } = await saveKunnBundleAPI(plan);
    setSchedules(rows);
    setAllSchedulesMap(prev => ({ ...prev, [contract.Id]: rows }));
    setSelectedContract(contract);
    setContracts(prev => prev.map(c => c.Id === contract.Id ? contract : c));
  }, [setSchedules, setAllSchedulesMap, setSelectedContract, setContracts]);

  const handleAutoGenerateSchedule = useCallback(async () => {
    if (!selectedContract) return;
    setLoading(true);
    try {
      const before = await fetchRepaymentSchedulesAPI(selectedContract.Id);
      await persistSchedule(regenerateKunnRows({
        previous: selectedContract, contract: { Id: selectedContract.Id }, before, changes: [], remove: [],
      }, selectedContract, todayIso()));
      showNotify('success', 'Đã tính lại toàn bộ Lịch Trả Nợ từ đầu.');
    } catch (err: any) {
      showNotify('error', err.message || 'Không thể lập lại lịch.');
    } finally {
      setLoading(false);
    }
  }, [setLoading, selectedContract, persistSchedule, showNotify]);

  const handleRecalculateSchedule = useCallback(async () => {
    if (!selectedContract || schedules.length === 0) return;
    setLoading(true);
    try {
      const redated = selectedContract.PrincipalRepaymentStartDate ? schedules : redateSchedules(
        schedules, selectedContract.RepaymentStartDate, selectedContract.DisbursementDate,
        maturityDateOf(selectedContract)
      );
      const recalculated = recalculateSchedules(redated, selectedContract);
      const { debtGroup: autoDebt } = getAutoDebtGroupInfo(recalculated, todayIso());
      const debtGroup = Math.max(selectedContract.DebtGroup ?? 1, autoDebt);
      await persistSchedule({
        previous: selectedContract, contract: { Id: selectedContract.Id, DebtGroup: debtGroup },
        before: schedules, changes: recalculated, remove: [],
      });
      showNotify('success', 'Đã cập nhật tính toán lại Lịch Trả Nợ.');
    } catch (err: any) {
      showNotify('error', err.message || 'Không thể tính lại lịch.');
    } finally {
      setLoading(false);
    }
  }, [setLoading, selectedContract, schedules, persistSchedule, showNotify]);

  const handleRateAdjSave = useRateAdjustment({ ...options, persistSchedule });

  return { handleAutoGenerateSchedule, handleRecalculateSchedule, handleRateAdjSave };
}
