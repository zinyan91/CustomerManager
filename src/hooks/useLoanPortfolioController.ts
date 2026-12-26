import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useParams, useNavigate } from 'react-router';
import { parseMoneyInput, todayIso } from '../lib/utils';
import { addMonthsToDate, parseKunnTenorMonths, computeOutstandingBalance, isBulletPrincipal, resolveMonthlyPrincipal, kunnPrincipal } from '../lib/loanMath';
import { getEffectiveActiveRate, buildRateFields } from '../lib/rateResolution';
import { totalUsableCapacity } from '../lib/collateralMath';
import { checkKunnAgainstContract, findKunnCreditContract, loanMethodOfKunn, resolveMasterHdtdNumber, isKunnSettled, isKunnOfClosedHdtd, hdtdEffectiveDatesOf, summarizeCreditContracts, totalsOfCreditContracts, computeRemainingTenorMonths } from '../lib/creditContract';
import { checkKunnTenor, getLoanProductRule } from '../lib/loanProductRules';
import { useSelectedCustomerId, useCustomerNavigate } from './useSelectedCustomerId';
import { kunnSchedulePath, loanSchedulePath, parseNumericId } from '../lib/customerRoutes';
import { checkCollateralCapacity, computeLimitGroups, findLimitGroupFor, parseCollateralIds } from '../lib/creditLimit';
import type { LoanContract, CreditContract } from '../types';
import { usePaymentModal } from './usePaymentModal';
import { useMultiSettlement } from './useMultiSettlement';
import { useCustomerPortfolio } from './useCustomerPortfolio';
import { useLoanWorkspaceOutlet } from './useCustomerProductDirectory';
import { blankFormFields, inheritMissingKunnTenor, kunnPrincipalPlan, nextKunnNumberFor } from '../lib/kunnForm';
import type { MasterHdtdGroup } from '../components/portfolio/MasterHdtdFilterTabs';
import { contractsForHdtd, masterHdtdFilterKey } from '../lib/portfolioFilters';
import { usesHdtdTenor } from '../lib/kunnFormRules';
import { useKunnForm } from './useKunnForm';
import { useKunnSave } from './useKunnSave';
import { useKunnDelete } from './useKunnDelete';
import { useRepaymentSchedule } from './useRepaymentSchedule';

export function useLoanPortfolioController() {
  const rememberKunn = useLoanWorkspaceOutlet()?.rememberKunn;
  const selectedCustomerId = useSelectedCustomerId();
  const setSelectedCustomerId = useCustomerNavigate();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawDisburse = searchParams.get('disburse');
  const disburseCreditContractId = parseNumericId(rawDisburse);
  const { kunnId: kunnIdParam } = useParams<{ kunnId: string }>();
  const deepKunnId = parseNumericId(kunnIdParam);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const showNotify = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  }, []);

  const [localTab, setMainTab] = useState<'kunn' | 'schedule'>('kunn');
  const scheduleRoute = deepKunnId !== null || searchParams.get('tab') === 'schedule';
  const mainTab = scheduleRoute ? 'schedule' : localTab;
  const [daApDeepKunnFor, setDaApDeepKunnFor] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedMasterFilter, setSelectedMasterFilter] = useState<string>('ALL');
  const [showSettledKunn, setShowSettledKunn] = useState(false);

  const editor = useKunnForm();
  const {
    formDraft, setForm, formHdtdNumber, setFormHdtdNumber,
    formKunnNumber, setFormKunnNumber, formCreditLimit, setFormCreditLimit,
    formCreditLimitCode, setFormCreditLimitCode, formCreditLimitAmount, setFormCreditLimitAmount,
    formLoanAmount, setFormLoanAmount, formMonthlyPrincipal, setFormMonthlyPrincipal,
    formCurrentBalance, setFormCurrentBalance, interestRateMode, setInterestRateMode,
    ratePreferential, setRatePreferential, ratePreferentialMonths, setRatePreferentialMonths,
    rateBase, setRateBase, rateMargin, setRateMargin,
    rateConditionSurcharge, setRateConditionSurcharge, rateFloor, setRateFloor,
    rateHistory, setRateHistory, newAdjDate, setNewAdjDate,
    newAdjBaseRate, setNewAdjBaseRate, newAdjMargin, setNewAdjMargin,
    newAdjPenalty, setNewAdjPenalty, newAdjReason, setNewAdjReason,
    formCollateralIds, setFormCollateralIds, applyFormFields, populateForm,
   } = editor;

  const portfolio = useCustomerPortfolio({
    selectedCustomerId,
    setSelectedCustomerId,
    onNotify: showNotify,
    onCustomerChanged: () => {
      setSelectedMasterFilter('ALL');
      setShowSettledKunn(false);
      setShowForm(false);
      setMainTab('kunn');
    },
    onContractOpened: (c) => {
      setShowForm(true);
      populateForm(c, portfolio.creditContracts);
    },
    onContractClosed: () => setShowForm(false),
  });

  const {
    searchCif, setSearchCif, searchName, setSearchName, searchContract, setSearchContract,
    isSearching, allCustomers,
    foundCustomer, creditContracts, contracts, setContracts, collaterals, cards,
    selectedContract, setSelectedContract, schedules, setSchedules,
    allSchedulesMap, setAllSchedulesMap,
    search: handleSearch, selectContract: handleSelectContract, reloadContractSchedules,
  } = portfolio;

  const formCreditContract = findKunnCreditContract({
    CreditContractId: formDraft.CreditContractId,
    ContractNumber: formHdtdNumber,
  }, creditContracts);
  const form = useMemo(() => inheritMissingKunnTenor({
    ...formDraft,
    LoanMethod: formCreditContract?.LoanMethod?.trim() || formDraft.LoanMethod,
  }, formCreditContract), [formDraft, formCreditContract]);
  const selectedLoanMethod = selectedContract ? loanMethodOfKunn(selectedContract, creditContracts) : null;
  const scheduleCustomerReady = selectedCustomerId !== null && foundCustomer?.Id === selectedCustomerId;
  const selectedKunnId = selectedContract?.Id ?? null;

  useEffect(() => {
    if (scheduleCustomerReady) {
      rememberKunn?.(selectedCustomerId, scheduleRoute ? deepKunnId : selectedKunnId);
    }
  }, [rememberKunn, scheduleRoute, scheduleCustomerReady, selectedCustomerId, deepKunnId, selectedKunnId]);

  useEffect(() => {
    if (deepKunnId === null || foundCustomer?.Id !== selectedCustomerId) {
      if (daApDeepKunnFor !== null) setDaApDeepKunnFor(null);
      return;
    }
    if (daApDeepKunnFor === deepKunnId) return;
    const k = contracts.find(c => c.Id === deepKunnId);
    if (!k) return;
    setDaApDeepKunnFor(deepKunnId);
    void reloadContractSchedules(k);
  }, [deepKunnId, daApDeepKunnFor, selectedCustomerId, foundCustomer, contracts, reloadContractSchedules]);

  const selectSchedule = (id: number | null) => {
    if (selectedCustomerId === null) return;
    rememberKunn?.(selectedCustomerId, id);
    navigate(id === null ? loanSchedulePath(selectedCustomerId) : kunnSchedulePath(selectedCustomerId, id));
  };
  const scheduleContract = scheduleRoute
    ? scheduleCustomerReady && selectedContract?.Id === deepKunnId ? selectedContract : null
    : selectedContract;

  const paymentModalProps = usePaymentModal({
    selectedContract,
    schedules,
    onSaved: ({ schedules: newSchedules, balance, debtGroup, settled }) => {
      setSchedules(newSchedules);
      if (selectedContract) {
        setAllSchedulesMap(prev => ({ ...prev, [selectedContract.Id]: newSchedules }));
        const updated = {
          ...selectedContract,
          CurrentBalance: balance,
          DebtGroup: debtGroup,
          ...(settled ? { IsSettled: true } : {}),
        };
        setSelectedContract(updated);
        setContracts(prev => prev.map(c => c.Id === updated.Id ? updated : c));
      }
    },
    onNotify: showNotify,
    onLoadingChange: setLoading,
  });

  const openContractsForSettlement = useMemo(() => contracts.filter(c => !c.IsSettled), [contracts]);
  const multiSettlementProps = useMultiSettlement({
    openContracts: openContractsForSettlement,
    creditContracts,
    schedulesMap: allSchedulesMap,
    onSettled: (results) => {
      const byId = new Map(results.map(r => [r.contract.Id, r]));
      setAllSchedulesMap(prev => {
        const next = { ...prev };
        for (const r of results) {
          if (r.schedules) next[r.contract.Id] = r.schedules;
          else delete next[r.contract.Id];
        }
        return next;
      });
      setContracts(prev => prev.map(c => byId.get(c.Id)?.contract ?? c));
      const current = selectedContract ? byId.get(selectedContract.Id) : undefined;
      if (current?.schedules) {
        setSelectedContract(current.contract);
        setSchedules(current.schedules);
      } else if (current) {
        portfolio.reloadContractSchedules(current.contract);
      }
    },
    onNotify: showNotify,
    onLoadingChange: setLoading,
  });

  useEffect(() => {
    const isSingleLoan = form.LoanMethod === 'Cho vay từng lần' || form.LoanMethod === 'Hạn mức tín dụng từng lần';
    if (isSingleLoan) {
      if (!usesHdtdTenor(form.LoanMethod) && form.LoanTenorMonths && !form.ContractEndDate) {
        const kunnTenorStr = `${form.LoanTenorMonths} tháng`;
        setForm(prev => {
          if (prev.KunnTenor !== kunnTenorStr) {
            return { ...prev, KunnTenor: kunnTenorStr };
          }
          return prev;
        });
      }
    } else if (form.LoanMethod === 'Hạn mức tín dụng' || form.LoanMethod?.includes('Hạn mức')) {
      setForm(prev => ({
        ...prev,
        LoanPurposeType: 'Kinh doanh',
        LoanPurpose: prev.LoanPurpose || 'Cho vay Phục vụ Hoạt động Kinh doanh'
      }));
    }
  }, [setForm, form.LoanMethod, form.LoanTenorMonths, form.ContractEndDate]);

  useEffect(() => {
    if (form.ContractStartDate && form.LoanTenorMonths && !form.ContractEndDate) {
      const calculatedEnd = addMonthsToDate(form.ContractStartDate, form.LoanTenorMonths);
      if (calculatedEnd && calculatedEnd !== form.ContractEndDate) {
        setForm(prev => ({ ...prev, ContractEndDate: calculatedEnd }));
      }
    }
  }, [setForm, form.ContractStartDate, form.LoanTenorMonths, form.ContractEndDate]);

  useEffect(() => {
    if (form.DisbursementDate) {
      if (selectedContract && form.Id === selectedContract.Id &&
          form.DisbursementDate === selectedContract.DisbursementDate &&
          (form.ContractEndDate || null) === (selectedContract.ContractEndDate || null) &&
          (formDraft.KunnTenor || null) === (selectedContract.KunnTenor || null) &&
          (formDraft.LoanTenorMonths ?? null) === (selectedContract.LoanTenorMonths ?? null) &&
          form.LoanMethod === selectedLoanMethod) return;
      if (form.ContractEndDate && form.LoanMethod !== 'Hạn mức tín dụng') {
        const remaining = (usesHdtdTenor(form.LoanMethod) && formCreditContract?.LoanTenorMonths)
          || computeRemainingTenorMonths(form.DisbursementDate, form.ContractEndDate);
        if (remaining > 0) {
          const kunnTenorStr = `${remaining} tháng`;
          setForm(prev => {
            if (prev.KunnTenor !== kunnTenorStr || prev.KunnDueDate !== prev.ContractEndDate || prev.LoanTenorMonths !== remaining) {
              return {
                ...prev,
                KunnTenor: kunnTenorStr,
                LoanTenorMonths: remaining,
                KunnDueDate: prev.ContractEndDate || prev.KunnDueDate,
              };
            }
            return prev;
          });
          return;
        }
      }
      const months = parseKunnTenorMonths(form.KunnTenor) || form.LoanTenorMonths || 0;
      if (months > 0) {
        const calculatedKunnEnd = addMonthsToDate(form.DisbursementDate, months);
        if (calculatedKunnEnd) {
          setForm(prev => prev.KunnDueDate === calculatedKunnEnd ? prev : { ...prev, KunnDueDate: calculatedKunnEnd });
        }
      }
    }
  }, [setForm, form.Id, form.DisbursementDate, form.ContractEndDate, form.LoanMethod, form.KunnTenor, form.LoanTenorMonths, formDraft.KunnTenor, formDraft.LoanTenorMonths, formCreditContract?.LoanTenorMonths, selectedContract, selectedLoanMethod]);

  const parsedPref = parseFloat(ratePreferential);
  const prefInput = ratePreferential.trim() === '' || Number.isNaN(parsedPref) ? null : parsedPref;
  const parsedBase = parseFloat(rateBase);
  const baseInput = rateBase.trim() === '' || Number.isNaN(parsedBase) ? null : parsedBase;

  const prefVal = prefInput ?? 0;
  const baseVal = baseInput ?? 0;
  const marginVal = parseFloat(rateMargin) || 0;
  const surchargeVal = parseFloat(rateConditionSurcharge) || 0;

  const postPrefRate = prefVal + marginVal;
  const normalRate = baseVal + marginVal;
  const prefMonths = parseInt(ratePreferentialMonths, 10) || 0;

  const draftRateContract = useMemo(() => ({
    DisbursementDate: form.DisbursementDate || form.ContractStartDate || null,
    PenaltySurcharge: surchargeVal,
    RateHistory: rateHistory.length > 0 ? rateHistory : null,
    ...buildRateFields(interestRateMode, {
      prefPercent: prefInput,
      prefMonths,
      basePercent: baseInput,
      marginPercent: marginVal,
      floorPercent: rateFloor.trim() === '' ? null : parseFloat(rateFloor) || 0,
    }),
  }) as LoanContract, [
    form.DisbursementDate, form.ContractStartDate, interestRateMode,
    prefInput, prefMonths, baseInput, marginVal, surchargeVal, rateFloor, rateHistory,
  ]);

  const hasConfiguredRate = (interestRateMode === 'pref' && prefInput !== null)
    || (interestRateMode === 'base' && (baseInput !== null || marginVal !== 0))
    || rateHistory.length > 0;
  const currentActiveRateDisplay = hasConfiguredRate
    ? getEffectiveActiveRate(draftRateContract) * 100
    : 0;

  const creditLimitNum = parseMoneyInput(formCreditLimit);
  const kunnLoanAmountNum = parseMoneyInput(formLoanAmount);

  const formTotalPeriods = parseKunnTenorMonths(form.KunnTenor) || form.LoanTenorMonths || 0;
  const formPrincipalPlan = kunnPrincipalPlan(form);
  const suggestedMonthlyPrincipal = isBulletPrincipal(form) || (usesHdtdTenor(form.LoanMethod) && formTotalPeriods <= 0)
    ? 0
    : resolveMonthlyPrincipal(
        {
          MonthlyPrincipalAmount: null,
          LoanAmount: kunnLoanAmountNum,
          CurrentBalance: undefined,
          PrincipalGracePeriodMonths: Math.max(0, formPrincipalPlan.graceMonths),
        },
        formPrincipalPlan.totalPeriods
      );

  const effectiveFormHdtdNo = (formHdtdNumber ? formHdtdNumber.trim() : (selectedContract ? String(resolveMasterHdtdNumber(selectedContract, creditContracts) || '') : '')) || '';

  const masterHdtdInfo = useMemo(() => {
    const rawNo = (formHdtdNumber || '').trim();
    const matchedCc = formCreditContract;
    if (!rawNo && !matchedCc) return null;

    const dates = hdtdEffectiveDatesOf({ CreditContractId: matchedCc?.Id ?? null }, creditContracts);
    const existingKunns = contracts.filter(
      k => (resolveMasterHdtdNumber(k, creditContracts) || '').toLowerCase() === rawNo.toLowerCase()
    );

    const issues = checkKunnAgainstContract(
      {
        DisbursementDate: form.DisbursementDate || null,
        KunnDueDate: form.KunnDueDate || null,
        LoanAmount: kunnLoanAmountNum,
      },
      matchedCc || { HdtdNumber: rawNo, ContractStartDate: dates?.startDate || null, ContractEndDate: dates?.endDate || null, IsClosed: false }
    );

    const tenorCheck = checkKunnTenor(form.LoanMethod, parseKunnTenorMonths(form.KunnTenor));
    if (!tenorCheck.ok && tenorCheck.message) {
      issues.push({ level: 'warn', field: 'KunnTenor', message: tenorCheck.message });
    }

    return { matchedCc, dates, existingKunnCount: existingKunns.length, issues };
  }, [formHdtdNumber, formCreditContract, creditContracts, contracts, form.DisbursementDate, form.KunnDueDate, form.LoanMethod, form.KunnTenor, kunnLoanAmountNum]);

  const selectedCollateralIds = useMemo(() =>
    formCollateralIds.length > 0 || !formCreditContract ? formCollateralIds : parseCollateralIds(formCreditContract),
  [formCollateralIds, formCreditContract]);

  const isFormMasterHdtdClosed = !!masterHdtdInfo?.matchedCc?.IsClosed;

  const selectableCreditContracts = useMemo(
    () => creditContracts.filter(cc => !cc.IsClosed),
    [creditContracts]
  );

  const masterHdtdGroups = useMemo<MasterHdtdGroup[]>(() => {
    const map = new Map<string, LoanContract[]>();
    contracts.forEach(c => {
      const masterNo = masterHdtdFilterKey(c, creditContracts);
      const list = map.get(masterNo) || [];
      list.push(c);
      map.set(masterNo, list);
    });

    creditContracts.forEach(cc => {
      if (cc.HdtdNumber && !map.has(cc.HdtdNumber)) {
        map.set(cc.HdtdNumber, []);
      }
    });

    return Array.from(map.entries()).map(([masterNo, groupContracts]) => {
      const cc = creditContracts.find(x => x.HdtdNumber === masterNo);
      const totalCreditLimit = cc?.ContractAmount || 0;
      const totalKunnDisbursed = groupContracts.reduce((sum, k) => sum + kunnPrincipal(k), 0);
      const remainingLimit = totalCreditLimit > 0 ? Math.max(0, totalCreditLimit - totalKunnDisbursed) : 0;
      return {
        masterNo,
        contracts: groupContracts,
        masterContract: null,
        totalCreditLimit,
        totalKunnDisbursed,
        remainingLimit,
      };
    });
  }, [contracts, creditContracts]);

  const contractsInHdtdScope = useMemo(() => {
    return contractsForHdtd(contracts, creditContracts, selectedMasterFilter);
  }, [contracts, selectedMasterFilter, creditContracts]);

  const settledInScopeCount = useMemo(
    () => contractsInHdtdScope.filter(isKunnSettled).length,
    [contractsInHdtdScope]
  );

  const visibleContracts = useMemo(
    () => showSettledKunn ? contractsInHdtdScope : contractsInHdtdScope.filter(k => !isKunnSettled(k)),
    [contractsInHdtdScope, showSettledKunn]
  );

  const hiddenSettledCount = contractsInHdtdScope.length - visibleContracts.length;

  const selectMasterFilter = (filter: string) => {
    setSelectedMasterFilter(filter);
    const candidates = contractsForHdtd(contracts, creditContracts, filter)
      .filter(contract => showSettledKunn || !isKunnSettled(contract));
    if (selectedContract && candidates.some(contract => contract.Id === selectedContract.Id)) return;
    portfolio.cancelContractLoad();
    setShowForm(false);
    setSelectedContract(null);
    setSchedules([]);
    if (mainTab === 'schedule' && candidates.length) {
      void portfolio.openContract(candidates[0]);
    } else if (!candidates.length) {
      setMainTab('kunn');
    }
  };

  const unsettledCount = useMemo(() => contracts.filter(k => !isKunnSettled(k)).length, [contracts]);
  const closedHdtdCount = useMemo(
    () => contracts.filter(k => isKunnOfClosedHdtd(k, creditContracts) && !isKunnSettled(k)).length,
    [contracts, creditContracts]
  );

  const limitGroups = useMemo(() => computeLimitGroups(contracts.map(contract => ({
    ...contract,
    LoanMethod: loanMethodOfKunn(contract, creditContracts),
  })), {
    getOutstanding: (k) => computeOutstandingBalance(allSchedulesMap[k.Id], k),
    today: todayIso(),
    isClosed: (k) => isKunnOfClosedHdtd(k, creditContracts),
    getContractDates: (k) => hdtdEffectiveDatesOf(k, creditContracts),
  }), [contracts, creditContracts, allSchedulesMap]);

  const activeGroupForForm = useMemo(
    () => findLimitGroupFor(limitGroups, String(effectiveFormHdtdNo || '')),
    [effectiveFormHdtdNo, limitGroups]
  );

  const customerLimitTotals = useMemo(() => totalsOfCreditContracts(
    summarizeCreditContracts(creditContracts, contracts, {
      getOutstanding: (k) => computeOutstandingBalance(allSchedulesMap[k.Id], k),
      today: todayIso(),
    }),
    selectedMasterFilter === 'ALL' ? null : selectedMasterFilter
  ), [creditContracts, contracts, allSchedulesMap, selectedMasterFilter]);

  const matchedHdtdAmount = activeGroupForForm?.granted || creditLimitNum || 0;
  const maxAllowedLoanLtv = totalUsableCapacity(collaterals.filter(c => selectedCollateralIds.includes(c.Id)), todayIso());
  const currentMaxAllowedLoan = Math.min(
    matchedHdtdAmount > 0 ? matchedHdtdAmount : Infinity,
    maxAllowedLoanLtv
  );

  const isFormLoanAmountExceeded = kunnLoanAmountNum > 0 && matchedHdtdAmount > 0 && kunnLoanAmountNum > matchedHdtdAmount;
  const isFormCapacityExceeded = kunnLoanAmountNum > 0 && currentMaxAllowedLoan > 0 && kunnLoanAmountNum > currentMaxAllowedLoan;

  const capacityIssues = useMemo(() => checkCollateralCapacity(
    contracts.filter(c => !isKunnSettled(c)).map(c => ({
      ...c,
      LoanMethod: loanMethodOfKunn(c, creditContracts),
    })),
    collaterals,
    (k) => computeOutstandingBalance(allSchedulesMap[k.Id], k),
    todayIso(),
    cards
  ), [contracts, creditContracts, collaterals, allSchedulesMap, cards]);

  const applyCreditContractToForm = useCallback((cc: CreditContract, keepKunnNumber = false) => {
    setFormHdtdNumber(cc.HdtdNumber);
    setFormCreditLimit(cc.ContractAmount ? cc.ContractAmount.toLocaleString('vi-VN') : '');
    setFormCreditLimitCode(cc.ApprovalCode || '');
    setFormCreditLimitAmount(cc.ApprovalAmount ? cc.ApprovalAmount.toLocaleString('vi-VN') : '');

    setFormCollateralIds(parseCollateralIds(cc));

    if (!keepKunnNumber) {
      setFormKunnNumber(nextKunnNumberFor(cc.HdtdNumber, contracts));
    }

    const isRevolving = cc.LoanMethod === 'Hạn mức tín dụng';
    const rule = getLoanProductRule(cc.LoanMethod);
    const disbDate = todayIso();
    let calculatedTenorMonths = cc.LoanTenorMonths || (usesHdtdTenor(cc.LoanMethod) ? 0 : 12);
    let kunnDueDate = cc.ContractEndDate || '';

    if (cc.ContractEndDate && !isRevolving && !(usesHdtdTenor(cc.LoanMethod) && cc.LoanTenorMonths)) {
      const remainingMonths = computeRemainingTenorMonths(disbDate, cc.ContractEndDate);
      if (remainingMonths > 0) {
        calculatedTenorMonths = remainingMonths;
        kunnDueDate = cc.ContractEndDate;
      }
    }

    setForm(prev => ({
      ...prev,
      CreditContractId: cc.Id,
      LoanMethod: cc.LoanMethod || 'Cho vay từng lần',
      LoanPurpose: cc.LoanPurpose || prev.LoanPurpose,
      ContractStartDate: cc.ContractStartDate || prev.ContractStartDate,
      ContractEndDate: cc.ContractEndDate || prev.ContractEndDate,
      LoanTenorMonths: calculatedTenorMonths || undefined,
      KunnTenor: calculatedTenorMonths > 0 ? `${calculatedTenorMonths} tháng` : '',
      KunnDueDate: kunnDueDate || prev.KunnDueDate,
      DisbursementDate: disbDate,
      PenaltySurcharge: 0,
      PrincipalGracePeriodMonths: isRevolving ? 0 : prev.PrincipalGracePeriodMonths,
      PrincipalRepaymentMethod: isRevolving ? 'Gốc trả cuối kỳ' : (rule.defaultPrincipalMethod || 'Trả đều hàng tháng'),
      InterestRepaymentMethod: 'Trả hàng tháng theo dư nợ thực tế',
    }));
  }, [contracts, setFormCollateralIds, setForm, setFormKunnNumber, setFormCreditLimit, setFormCreditLimitCode, setFormHdtdNumber, setFormCreditLimitAmount]);

  const handleNewContract = useCallback((): boolean => {
    if (creditContracts.length === 0) {
      showNotify('error', 'Khách hàng chưa có HĐTD. Tạo ở tab Hợp Đồng Tín Dụng trước.');
      return false;
    }
    if (selectableCreditContracts.length === 0) {
      showNotify('error', 'Mọi HĐTD đã hết hiệu lực hoặc đã đóng.');
      return false;
    }

    setSelectedContract(null);
    setSchedules([]);
    const blank = blankFormFields(foundCustomer?.Id);
    applyFormFields(blank);

    const preferred = selectedMasterFilter !== 'ALL'
      ? selectableCreditContracts.find(cc => cc.HdtdNumber === selectedMasterFilter)
      : undefined;
    applyCreditContractToForm(preferred || selectableCreditContracts[0]);

    setMainTab('kunn');
    setShowForm(true);
    return true;
  }, [creditContracts, selectableCreditContracts, setSelectedContract, setSchedules, foundCustomer, applyFormFields, selectedMasterFilter, applyCreditContractToForm, showNotify]);

  const { handleSaveContract } = useKunnSave({
    portfolio, setLoading, showNotify, editor,
    form, formCreditContract, selectedCollateralIds, prefVal,
    baseVal, marginVal, currentActiveRateDisplay,
  });

  const { handleDeleteContract } = useKunnDelete({
    portfolio, setLoading, showNotify, setShowForm,
  });

  const { handleAutoGenerateSchedule, handleRecalculateSchedule, handleRateAdjSave } = useRepaymentSchedule({
    portfolio, setLoading, showNotify, editor,
  });

  useEffect(() => {
    if (disburseCreditContractId === null) return;
    if (allCustomers.length === 0) return;
    const cc = creditContracts.find(x => x.Id === disburseCreditContractId);
    if (!cc) return;
    if (!handleNewContract()) return;
    applyCreditContractToForm(cc);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.delete('disburse');
      return next;
    }, { replace: true });
  }, [disburseCreditContractId, allCustomers, creditContracts, handleNewContract, applyCreditContractToForm, setSearchParams]);

  useEffect(() => {
    if (rawDisburse === null) return;
    if (disburseCreditContractId !== null) return;
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.delete('disburse');
      return next;
    }, { replace: true });
  }, [rawDisburse, disburseCreditContractId, setSearchParams]);


  return {
    selectedCustomerId,
    setSelectedCustomerId,
    notification,
    setNotification,
    loading,
    mainTab,
    setMainTab,
    scheduleRoute,
    selectSchedule,
    deepKunnId,
    scheduleCustomerReady,
    scheduleContract,
    showForm,
    setShowForm,
    selectedMasterFilter,
    setSelectedMasterFilter: selectMasterFilter,
    form,
    setForm,
    formHdtdNumber,
    setFormHdtdNumber,
    formKunnNumber,
    setFormKunnNumber,
    formCreditLimit,
    setFormCreditLimit,
    formCreditLimitCode,
    setFormCreditLimitCode,
    formCreditLimitAmount,
    setFormCreditLimitAmount,
    formLoanAmount,
    setFormLoanAmount,
    formMonthlyPrincipal,
    setFormMonthlyPrincipal,
    formCurrentBalance,
    setFormCurrentBalance,
    interestRateMode,
    setInterestRateMode,
    ratePreferential,
    setRatePreferential,
    ratePreferentialMonths,
    setRatePreferentialMonths,
    rateBase,
    setRateBase,
    rateMargin,
    setRateMargin,
    rateConditionSurcharge,
    setRateConditionSurcharge,
    rateFloor,
    setRateFloor,
    rateHistory,
    setRateHistory,
    newAdjDate,
    setNewAdjDate,
    newAdjBaseRate,
    setNewAdjBaseRate,
    newAdjMargin,
    setNewAdjMargin,
    newAdjPenalty,
    setNewAdjPenalty,
    newAdjReason,
    setNewAdjReason,
    selectedCollateralIds,
    portfolio,
    searchCif,
    setSearchCif,
    searchName,
    setSearchName,
    searchContract,
    setSearchContract,
    isSearching,
    customerDirectory: portfolio.directory,
    foundCustomer,
    creditContracts,
    contracts,
    setContracts,
    collaterals,
    cards,
    selectedContract,
    setSelectedContract,
    schedules,
    setSchedules,
    allSchedulesMap,
    setAllSchedulesMap,
    handleSearch,
    handleSelectContract,
    paymentModalProps,
    multiSettlementProps,
    prefVal,
    baseVal,
    marginVal,
    surchargeVal,
    postPrefRate,
    normalRate,
    prefMonths,
    draftRateContract,
    currentActiveRateDisplay,
    creditLimitNum,
    customerLimitTotals,
    kunnLoanAmountNum,
    formTotalPeriods,
    suggestedMonthlyPrincipal,
    effectiveFormHdtdNo,
    masterHdtdInfo,
    isFormMasterHdtdClosed,
    selectableCreditContracts,
    masterHdtdGroups,
    visibleContracts,
    settledInScopeCount,
    hiddenSettledCount,
    showSettledKunn,
    setShowSettledKunn,
    unsettledCount,
    closedHdtdCount,
    limitGroups,
    activeGroupForForm,
    matchedHdtdAmount,
    maxAllowedLoanLtv,
    currentMaxAllowedLoan,
    isFormLoanAmountExceeded,
    isFormCapacityExceeded,
    capacityIssues,
    populateForm,
    applyCreditContractToForm,
    handleNewContract,
    handleSaveContract,
    handleDeleteContract,
    handleAutoGenerateSchedule,
    handleRecalculateSchedule,
    handleRateAdjSave,
    showNotify,
  };
}
