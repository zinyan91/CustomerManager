import { useCallback } from 'react';
import { saveKunnBundleAPI, fetchRepaymentSchedulesAPI } from '../lib/api';
import { parseMoneyInput, todayIso } from '../lib/utils';
import { parseKunnTenorMonths, isBulletPrincipal } from '../lib/loanMath';
import { isKunnSettled } from '../lib/creditContract';
import { parseCollateralIds } from '../lib/creditLimit';
import type { LoanContract, CreditContract } from '../types';
import { buildKunnPayload, checkLoanAmount, checkMonthlyPrincipal, kunnPrincipalPlan, nextKunnNumberFor, type KunnFormFields } from '../lib/kunnForm';
import { isPrincipalRepaymentLocked, usesHdtdTenor } from '../lib/kunnFormRules';
import { planKunnSave } from '../lib/kunnSavePlan';
import type { useCustomerPortfolio } from './useCustomerPortfolio';
import type { useKunnForm } from './useKunnForm';

interface Options {
  portfolio: ReturnType<typeof useCustomerPortfolio>;
  setLoading: (loading: boolean) => void;
  showNotify: (type: 'success' | 'error', message: string) => void;
  editor: ReturnType<typeof useKunnForm>;
  form: Partial<LoanContract>;
  formCreditContract?: CreditContract;
  selectedCollateralIds: number[];
  prefVal: number;
  baseVal: number;
  marginVal: number;
  currentActiveRateDisplay: number;
}

export function useKunnSave(options: Options) {
  const {
    portfolio, setLoading, showNotify, editor,
    form, formCreditContract, selectedCollateralIds, prefVal,
    baseVal, marginVal, currentActiveRateDisplay,
  } = options;
  const {
    foundCustomer, creditContracts, contracts, setContracts,
    selectedContract, setSelectedContract, setSchedules,
    setAllSchedulesMap,
  } = portfolio;
  const {
    formHdtdNumber, formKunnNumber, formCreditLimit, formCreditLimitCode,
    formCreditLimitAmount, formLoanAmount, formMonthlyPrincipal, formCurrentBalance,
    interestRateMode, ratePreferential, ratePreferentialMonths, rateBase,
    rateMargin, rateConditionSurcharge, rateFloor, rateHistory,
    populateForm,
  } = editor;

  const handleSaveContract = useCallback(async (e: React.FormEvent, forceInsert: boolean = false) => {
    e.preventDefault();
    setLoading(true);
    try {
      const targetCustomerId = foundCustomer?.Id || form.CustomerId;
      if (!targetCustomerId) {
        showNotify('error', 'Chọn khách hàng trước.');
        setLoading(false);
        return;
      }

      const matchedCc = formCreditContract;
      const existingContract = forceInsert ? null : selectedContract;
      const principalLocked = isPrincipalRepaymentLocked(matchedCc?.LoanMethod ?? form.LoanMethod);
      const repaymentContract = principalLocked && existingContract
        ? { ...form, PrincipalRepaymentMethod: existingContract.PrincipalRepaymentMethod }
        : form;
      const unsecured = matchedCc?.IsUnsecured === true;
      const collateralIds = unsecured
        ? selectedContract && !forceInsert && isKunnSettled(selectedContract) ? parseCollateralIds(selectedContract) : []
        : selectedCollateralIds;
      if (!unsecured && selectedCollateralIds.length === 0) {
        showNotify('error', 'HĐTD chưa gán TSBĐ. Gán ở tab Hợp Đồng Tín Dụng.');
        setLoading(false);
        return;
      }

      const effectiveContractNumber = formKunnNumber.trim()
        || nextKunnNumberFor(formHdtdNumber, contracts);

      const loanAmount = parseMoneyInput(formLoanAmount);

      const amountCheck = checkLoanAmount(loanAmount);
      if (!amountCheck.ok) {
        showNotify('error', amountCheck.message || 'Số tiền vay không hợp lệ.');
        setLoading(false);
        return;
      }

      if (usesHdtdTenor(repaymentContract.LoanMethod) &&
          !(parseKunnTenorMonths(repaymentContract.KunnTenor) || repaymentContract.LoanTenorMonths)) {
        throw new Error('Chưa có kỳ hạn khoản vay. Kiểm tra kỳ hạn trên HĐTD liên kết.');
      }
      const principalPlan = kunnPrincipalPlan(repaymentContract);
      if (!principalLocked && principalPlan.graceMonths === -1) {
        throw new Error('Ngày bắt đầu trả gốc phải trùng ngày đến hạn của một kỳ trả nợ.');
      }
      const principalCheck = checkMonthlyPrincipal({
        declared: parseMoneyInput(formMonthlyPrincipal) || null,
        loanAmount,
        ...principalPlan,
        isBullet: principalLocked || isBulletPrincipal(form),
      });

      if (!principalCheck.ok) {
        showNotify('error', principalCheck.message || 'Mức trả gốc không hợp lệ.');
        setLoading(false);
        return;
      }

      const fields: KunnFormFields = {
        hdtdNumber: formHdtdNumber,
        kunnNumber: effectiveContractNumber,
        contract: { ...repaymentContract, Id: existingContract?.Id, CreditContractId: matchedCc?.Id ?? form.CreditContractId },
        creditLimit: formCreditLimit,
        creditLimitCode: formCreditLimitCode,
        creditLimitAmount: formCreditLimitAmount,
        loanAmount: formLoanAmount,
        currentBalance: formCurrentBalance,
        ratePreferential,
        ratePreferentialMonths,
        rateBase,
        rateMargin,
        rateFloor,
        rateMode: interestRateMode,
        conditionSurcharge: rateConditionSurcharge,
        monthlyPrincipal: formMonthlyPrincipal,
        rateHistory,
        collateralIds,
      };

      const payload = buildKunnPayload({
        fields,
        customerId: targetCustomerId,
        contractNumber: effectiveContractNumber,
        prefPercent: prefVal,
        basePercent: baseVal,
        marginPercent: marginVal,
        activeRatePercent: currentActiveRateDisplay,
        creditContracts,
      });

      if (matchedCc) {
        payload.CreditContractId = matchedCc.Id;
      }

      if (principalLocked && existingContract) {
        payload.MonthlyPrincipalAmount = existingContract.MonthlyPrincipalAmount;
      }

      const existingSchedules = existingContract
        ? await fetchRepaymentSchedulesAPI(existingContract.Id)
        : null;
      const plan = planKunnSave(payload, existingContract, existingSchedules ?? [], creditContracts, principalLocked, todayIso());
      const { contract: savedContract, schedules: savedRows } = await saveKunnBundleAPI(plan);
      setSchedules(savedRows);
      setAllSchedulesMap(prev => ({ ...prev, [savedContract.Id]: savedRows }));

      setContracts(prev => {
        const idx = prev.findIndex(c => c.Id === savedContract.Id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = savedContract;
          return next;
        }
        return [savedContract, ...prev];
      });

      setSelectedContract(savedContract);
      populateForm(savedContract, creditContracts);
      showNotify('success', selectedContract && !forceInsert
        ? `Đã cập nhật KUNN ${savedContract.ContractNumber}`
        : `Đã giải ngân KUNN mới ${savedContract.ContractNumber}`
      );
    } catch (err: any) {
      showNotify('error', err.message || 'Không thể lưu khế ước.');
    } finally {
      setLoading(false);
    }
  }, [setLoading, foundCustomer, form, selectedCollateralIds, formCreditContract, formKunnNumber, formHdtdNumber, contracts, formCreditLimit, formLoanAmount, formMonthlyPrincipal, formCurrentBalance, interestRateMode, prefVal, baseVal, marginVal, rateFloor, rateHistory, selectedContract, creditContracts, setSchedules, setAllSchedulesMap, setContracts, setSelectedContract, populateForm, showNotify, currentActiveRateDisplay, formCreditLimitAmount, formCreditLimitCode, ratePreferential, ratePreferentialMonths, rateBase, rateMargin, rateConditionSurcharge]);

  return { handleSaveContract };
}
