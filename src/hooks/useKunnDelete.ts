import { useCallback } from 'react';
import { deleteContractAPI } from '../lib/api';
import { useConfirm } from '../context/ConfirmContext';
import type { LoanContract } from '../types';
import type { useCustomerPortfolio } from './useCustomerPortfolio';

interface Options {
  portfolio: ReturnType<typeof useCustomerPortfolio>;
  setLoading: (loading: boolean) => void;
  showNotify: (type: 'success' | 'error', message: string) => void;
  setShowForm: (open: boolean) => void;
}

export function useKunnDelete(options: Options) {
  const {
    portfolio, setLoading, showNotify, setShowForm,
  } = options;
  const {
    setContracts, selectedContract, setSelectedContract, setSchedules,
    setAllSchedulesMap,
  } = portfolio;

  const confirm = useConfirm();

  const handleDeleteContract = useCallback(async (c: LoanContract) => {
    const ok = await confirm({
      title: 'Xoá Khế ước nhận nợ',
      message: `Bạn có chắc muốn xóa KUNN "${c.ContractNumber}"?`,
      confirmText: 'Xoá KUNN',
      tone: 'danger',
    });
    if (!ok) return;
    setLoading(true);
    try {
      await deleteContractAPI(c.Id);
      setAllSchedulesMap(prev => {
        const next = { ...prev };
        delete next[c.Id];
        return next;
      });
      setContracts(prev => prev.filter(x => x.Id !== c.Id));
      if (selectedContract?.Id === c.Id) {
        setSelectedContract(null);
        setSchedules([]);
        setShowForm(false);
      }
      showNotify('success', `Đã xóa KUNN ${c.ContractNumber}`);
    } catch (err: any) {
      showNotify('error', err.message || 'Không thể xóa khế ước.');
    } finally {
      setLoading(false);
    }
  }, [setLoading, setShowForm, confirm, selectedContract, setSelectedContract, setSchedules, setContracts, setAllSchedulesMap, showNotify]);

  return { handleDeleteContract };
}
