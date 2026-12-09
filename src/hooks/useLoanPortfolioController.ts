import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useParams, useNavigate } from 'react-router';
import {
  saveContractAPI, deleteContractAPI, saveKunnPrincipalPlanAPI,
  bulkSaveRepaymentSchedulesAPI, deleteRepaymentSchedulesByContractAPI,
  deleteRepaymentSchedulesByIdsAPI, fetchRepaymentSchedulesAPI
} from '../lib/api';
import { parseMoneyInput, todayIso } from '../lib/utils';
import { scheduleRowsForContract, reconcileScheduleRows, hasPaymentRecord } from '../lib/scheduleSync';
import {
  addMonthsToDate, parseKunnTenorMonths,
  recalculateSchedules, repriceUnpaidScheduleInterest, computeOutstandingBalance,
  isBulletPrincipal, redateSchedules, resolveMonthlyPrincipal,
  getAutoDebtGroupInfo, maturityDateOf, kunnPrincipal
} from '../lib/loanMath';
import {
  buildContractRateTimeline,
  getEffectiveActiveRate,
  buildRateFields,
} from '../lib/rateResolution';
import { totalUsableCapacity } from '../lib/collateralMath';
import { useConfirm } from '../context/ConfirmContext';
import { checkKunnAgainstContract, findKunnCreditContract, loanMethodOfKunn, resolveMasterHdtdNumber, isKunnSettled, isKunnOfClosedHdtd, hdtdEffectiveDatesOf, summarizeCreditContracts, totalsOfCreditContracts, computeRemainingTenorMonths } from '../lib/creditContract';
import { checkKunnTenor, getLoanProductRule } from '../lib/loanProductRules';
import { useSelectedCustomerId, useCustomerNavigate } from './useSelectedCustomerId';
import { kunnSchedulePath, loanSchedulePath, parseNumericId } from '../lib/customerRoutes';
import { checkCollateralCapacity, computeLimitGroups, findLimitGroupFor, parseCollateralIds } from '../lib/creditLimit';
import type { LoanContract, CreditContract, RateAdjustmentHistoryItem } from '../types';
import { usePaymentModal } from './usePaymentModal';
import { useMultiSettlement } from './useMultiSettlement';
import { useCustomerPortfolio } from './useCustomerPortfolio';
import { useLoanWorkspaceOutlet } from './useCustomerProductDirectory';
import {
  blankFormFields, buildKunnPayload, checkLoanAmount, checkMonthlyPrincipal, contractToFormFields,
  generateKunnSchedule, inheritMissingKunnTenor, kunnPrincipalPlan, kunnScheduleInputs, nextKunnNumberFor, type KunnFormFields,
} from '../lib/kunnForm';
import type { MasterHdtdGroup } from '../components/portfolio/MasterHdtdFilterTabs';
import { contractsForHdtd, masterHdtdFilterKey } from '../lib/portfolioFilters';
import { isPrincipalRepaymentLocked, usesHdtdTenor } from '../lib/kunnFormRules';
import { checkCollectedPeriodsForPrincipalStart, redateKunnScheduleAfterCollection, repriceUnpaidInterestAfterPrincipalEdit, reschedulePrincipalPlanAfterCollection } from '../lib/kunnScheduleEdit';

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

  const [formDraft, setForm] = useState<Partial<LoanContract>>({});
  const [formHdtdNumber, setFormHdtdNumber] = useState('');
  const [formKunnNumber, setFormKunnNumber] = useState('');
  const [formCreditLimit, setFormCreditLimit] = useState('');
  const [formCreditLimitCode, setFormCreditLimitCode] = useState('');
  const [formCreditLimitAmount, setFormCreditLimitAmount] = useState('');
  const [formLoanAmount, setFormLoanAmount] = useState('');
  const [formMonthlyPrincipal, setFormMonthlyPrincipal] = useState('');
  const [formCurrentBalance, setFormCurrentBalance] = useState('');

  const [interestRateMode, setInterestRateMode] = useState<'pref' | 'base'>('pref');
  const [ratePreferential, setRatePreferential] = useState('');
  const [ratePreferentialMonths, setRatePreferentialMonths] = useState('');
  const [rateBase, setRateBase] = useState('');
  const [rateMargin, setRateMargin] = useState('');
  const [rateConditionSurcharge, setRateConditionSurcharge] = useState('0');
  const [rateFloor, setRateFloor] = useState('');
  const [rateHistory, setRateHistory] = useState<RateAdjustmentHistoryItem[]>([]);

  const [newAdjDate, setNewAdjDate] = useState('');
  const [newAdjBaseRate, setNewAdjBaseRate] = useState('');
  const [newAdjMargin, setNewAdjMargin] = useState('');
  const [newAdjPenalty, setNewAdjPenalty] = useState('');
  const [newAdjReason, setNewAdjReason] = useState('');

  const [formCollateralIds, setFormCollateralIds] = useState<number[]>([]);

  const applyFormFields = useCallback((fields: KunnFormFields) => {
    setFormHdtdNumber(fields.hdtdNumber);
    setFormKunnNumber(fields.kunnNumber);
    setForm(fields.contract);
    setFormCreditLimit(fields.creditLimit);
    setFormCreditLimitCode(fields.creditLimitCode);
    setFormCreditLimitAmount(fields.creditLimitAmount);
    setFormLoanAmount(fields.loanAmount);
    setFormMonthlyPrincipal(fields.monthlyPrincipal);
    setFormCurrentBalance(fields.currentBalance);
    setRatePreferential(fields.ratePreferential);
    setRatePreferentialMonths(fields.ratePreferentialMonths);
    setRateBase(fields.rateBase);
    setRateMargin(fields.rateMargin);
    setRateFloor(fields.rateFloor);
    setInterestRateMode(fields.rateMode);
    setRateConditionSurcharge(fields.conditionSurcharge);
    setRateHistory(fields.rateHistory);
    setNewAdjDate('');
    setNewAdjBaseRate('');
    setNewAdjMargin('');
    setNewAdjPenalty('');
    setNewAdjReason('');
    setFormCollateralIds(fields.collateralIds);
  }, []);

  const populateForm = useCallback((c: LoanContract, ccs: CreditContract[] = []) => {
    applyFormFields(contractToFormFields(c, ccs));
  }, [applyFormFields]);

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
  }, [form.LoanMethod, form.LoanTenorMonths, form.ContractEndDate]);

  useEffect(() => {
    if (form.ContractStartDate && form.LoanTenorMonths && !form.ContractEndDate) {
      const calculatedEnd = addMonthsToDate(form.ContractStartDate, form.LoanTenorMonths);
      if (calculatedEnd && calculatedEnd !== form.ContractEndDate) {
        setForm(prev => ({ ...prev, ContractEndDate: calculatedEnd }));
      }
    }
  }, [form.ContractStartDate, form.LoanTenorMonths, form.ContractEndDate]);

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
        if (calculatedKunnEnd && calculatedKunnEnd !== form.KunnDueDate) {
          setForm(prev => ({ ...prev, KunnDueDate: calculatedKunnEnd }));
        }
      }
    }
  }, [form.Id, form.DisbursementDate, form.ContractEndDate, form.LoanMethod, form.KunnTenor, form.LoanTenorMonths, formDraft.KunnTenor, formDraft.LoanTenorMonths, formCreditContract?.LoanTenorMonths, selectedContract, selectedLoanMethod]);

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
    contracts,
    collaterals,
    (k) => computeOutstandingBalance(allSchedulesMap[k.Id], k),
    todayIso(),
    cards
  ), [contracts, collaterals, allSchedulesMap, cards]);

  const applyCreditContractToForm = useCallback((cc: CreditContract) => {
    setFormHdtdNumber(cc.HdtdNumber);
    setFormCreditLimit(cc.ContractAmount ? cc.ContractAmount.toLocaleString('vi-VN') : '');
    setFormCreditLimitCode(cc.ApprovalCode || '');
    setFormCreditLimitAmount(cc.ApprovalAmount ? cc.ApprovalAmount.toLocaleString('vi-VN') : '');

    setFormCollateralIds(parseCollateralIds(cc));

    const generatedKunnNo = nextKunnNumberFor(cc.HdtdNumber, contracts);

    setFormKunnNumber(generatedKunnNo);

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
  }, [contracts]);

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
      const draft = existingContract ? { ...existingContract, ...payload } : null;
      const explicitPrincipalPlan = !!(draft?.PrincipalRepaymentStartDate || existingContract?.PrincipalRepaymentStartDate);
      const principalAdjusted = existingContract && draft && existingSchedules
        ? reschedulePrincipalPlanAfterCollection(existingSchedules, existingContract, draft)
        : null;
      const repricedPrincipalPlan = principalAdjusted && existingContract && draft && existingSchedules
        ? repriceUnpaidInterestAfterPrincipalEdit(existingSchedules, principalAdjusted, existingContract, draft)
        : null;
      const dateRedated = !principalAdjusted && !explicitPrincipalPlan && existingContract && draft && existingSchedules
        ? redateKunnScheduleAfterCollection(existingSchedules, existingContract, draft)
        : null;
      const redated = repricedPrincipalPlan ?? dateRedated;
      if (!redated && existingContract && draft && existingSchedules &&
          existingSchedules.some(hasPaymentRecord) &&
          JSON.stringify(kunnScheduleInputs(existingContract)) !== JSON.stringify(kunnScheduleInputs(draft))) {
        checkCollectedPeriodsForPrincipalStart(existingSchedules, scheduleRowsForContract(generateKunnSchedule(draft), draft.Id));
      }
      if (redated) {
        payload.DebtGroup = getAutoDebtGroupInfo(redated, todayIso()).debtGroup;
      }

      const { DebtGroup: nextDebtGroup, ...otherFields } = payload;
      delete otherFields.PrincipalRepaymentStartDate;
      delete otherFields.MonthlyPrincipalAmount;
      const savedContract = await saveContractAPI(principalAdjusted ? otherFields : payload);
      if (principalAdjusted && existingContract && draft && existingSchedules) {
        const principalPlan = { ...draft, DebtGroup: nextDebtGroup };
        await saveKunnPrincipalPlanAPI(existingContract, principalPlan, existingSchedules, principalAdjusted);
        savedContract.PrincipalRepaymentStartDate = principalPlan.PrincipalRepaymentStartDate ?? null;
        savedContract.MonthlyPrincipalAmount = principalPlan.MonthlyPrincipalAmount ?? null;
        if (nextDebtGroup != null) savedContract.DebtGroup = nextDebtGroup;
      }
      const lichHienCo = existingSchedules ?? await fetchRepaymentSchedulesAPI(savedContract.Id);
      const previousPlanContract = existingContract && inheritMissingKunnTenor({
        ...existingContract,
        LoanMethod: loanMethodOfKunn(existingContract, creditContracts),
      }, findKunnCreditContract(existingContract, creditContracts));
      const samePrincipalPlan = previousPlanContract &&
        JSON.stringify(kunnScheduleInputs(previousPlanContract)) === JSON.stringify(kunnScheduleInputs(savedContract));
      if (redated) {
        if (repricedPrincipalPlan && principalAdjusted) {
          const interestChanged = repricedPrincipalPlan.filter((row, index) => row !== principalAdjusted[index]);
          if (interestChanged.length > 0) await bulkSaveRepaymentSchedulesAPI(interestChanged);
        } else {
          const changed = redated.filter((row, index) => row !== lichHienCo[index]);
          if (changed.length > 0) await bulkSaveRepaymentSchedulesAPI(changed);
        }
        setSchedules(redated);
        setAllSchedulesMap(prev => ({ ...prev, [savedContract.Id]: redated }));
      } else if (samePrincipalPlan && existingContract && lichHienCo.length > 0) {
        const rateChanged = JSON.stringify(buildContractRateTimeline(existingContract)) !==
          JSON.stringify(buildContractRateTimeline(savedContract)) ||
          existingContract.InterestRate !== savedContract.InterestRate;
        if (rateChanged) {
          const previous = repriceUnpaidScheduleInterest(lichHienCo, existingContract);
          const repriced = repriceUnpaidScheduleInterest(lichHienCo, savedContract).map((row, index) =>
            row.InterestAmount === previous[index].InterestAmount ? lichHienCo[index] : row);
          const changed = repriced.filter((row, index) => row !== lichHienCo[index]);
          if (changed.length > 0) await bulkSaveRepaymentSchedulesAPI(changed);
          setSchedules(repriced);
          setAllSchedulesMap(prev => ({ ...prev, [savedContract.Id]: repriced }));
        }
      } else if (!(principalLocked && samePrincipalPlan)) {
        const rawGen = generateKunnSchedule(savedContract);

        const rowsMoi = scheduleRowsForContract(rawGen, savedContract.Id);
        const doiChieu = reconcileScheduleRows(lichHienCo, rowsMoi, explicitPrincipalPlan || lichHienCo.some(hasPaymentRecord));

        if (doiChieu.ambiguousPeriods.length > 0) {
          throw new Error(
            `Lịch trả nợ đang có kỳ trùng nhau (kỳ ${doiChieu.ambiguousPeriods.join(', ')}). `
            + 'Dọn các kỳ trùng trước khi lưu, hệ thống không tự chọn bản nào là đúng.'
          );
        }
        if (doiChieu.blockedPaidPeriods.length > 0) {
          throw new Error(
            `Rút ngắn kỳ hạn sẽ bỏ kỳ ${doiChieu.blockedPaidPeriods.join(', ')} vốn đã ghi nhận thu tiền. `
            + 'Xử lý các kỳ đó trước, hệ thống không tự xoá lịch sử thu.'
          );
        }

        await bulkSaveRepaymentSchedulesAPI(doiChieu.toUpsert);
        await deleteRepaymentSchedulesByIdsAPI(doiChieu.toDeleteIds);
        const genSchedules = await fetchRepaymentSchedulesAPI(savedContract.Id);

        const autoDebt = getAutoDebtGroupInfo(genSchedules, todayIso());
        if (savedContract.DebtGroup !== autoDebt.debtGroup) {
          savedContract.DebtGroup = autoDebt.debtGroup;
          await saveContractAPI(savedContract);
        }

        setSchedules(genSchedules);
        setAllSchedulesMap(prev => ({ ...prev, [savedContract.Id]: genSchedules }));
      }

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
  }, [foundCustomer, form, selectedCollateralIds, formCreditContract, formKunnNumber, formHdtdNumber, contracts, formCreditLimit, formLoanAmount, formMonthlyPrincipal, formCurrentBalance, interestRateMode, prefVal, prefMonths, baseVal, marginVal, surchargeVal, rateFloor, rateHistory, selectedContract, creditContracts, setSchedules, setAllSchedulesMap, setContracts, setSelectedContract, populateForm, showNotify, currentActiveRateDisplay, formCreditLimitAmount, formCreditLimitCode, ratePreferential, ratePreferentialMonths, rateBase, rateMargin, rateConditionSurcharge]);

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
      await deleteRepaymentSchedulesByContractAPI(c.Id);
      await deleteContractAPI(c.Id);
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
  }, [confirm, selectedContract, setSelectedContract, setSchedules, setContracts, showNotify]);

  const handleAutoGenerateSchedule = useCallback(async () => {
    if (!selectedContract) return;
    setLoading(true);
    try {
      const rawGen = generateKunnSchedule(selectedContract);

      const rowsMoi = scheduleRowsForContract(rawGen, selectedContract.Id);

      await deleteRepaymentSchedulesByContractAPI(selectedContract.Id);
      await bulkSaveRepaymentSchedulesAPI(rowsMoi);
      const freshSchedules = await fetchRepaymentSchedulesAPI(selectedContract.Id);
      setSchedules(freshSchedules);
      setAllSchedulesMap(prev => ({ ...prev, [selectedContract.Id]: freshSchedules }));

      const autoDebt = getAutoDebtGroupInfo(freshSchedules, todayIso());
      if (selectedContract.DebtGroup !== autoDebt.debtGroup) {
        const updated = { ...selectedContract, DebtGroup: autoDebt.debtGroup };
        await saveContractAPI(updated);
        setSelectedContract(updated);
        setContracts(prev => prev.map(c => c.Id === updated.Id ? updated : c));
      }
      showNotify('success', 'Đã tính lại toàn bộ Lịch Trả Nợ từ đầu.');
    } catch (err: any) {
      showNotify('error', err.message || 'Không thể lập lại lịch.');
    } finally {
      setLoading(false);
    }
  }, [selectedContract, setSchedules, setAllSchedulesMap, setSelectedContract, setContracts, showNotify]);

  const handleRecalculateSchedule = useCallback(async () => {
    if (!selectedContract || schedules.length === 0) return;
    setLoading(true);
    try {
      const redated = selectedContract.PrincipalRepaymentStartDate ? schedules : redateSchedules(
        schedules, selectedContract.RepaymentStartDate, selectedContract.DisbursementDate,
        maturityDateOf(selectedContract)
      );
      const recalculated = recalculateSchedules(redated, selectedContract);
      await bulkSaveRepaymentSchedulesAPI(recalculated);
      setSchedules(recalculated);
      setAllSchedulesMap(prev => ({ ...prev, [selectedContract.Id]: recalculated }));

      const autoDebt = getAutoDebtGroupInfo(recalculated, todayIso());
      if (selectedContract.DebtGroup !== autoDebt.debtGroup) {
        const updated = { ...selectedContract, DebtGroup: autoDebt.debtGroup };
        await saveContractAPI(updated);
        setSelectedContract(updated);
        setContracts(prev => prev.map(c => c.Id === updated.Id ? updated : c));
      }
      showNotify('success', 'Đã cập nhật tính toán lại Lịch Trả Nợ.');
    } catch (err: any) {
      showNotify('error', err.message || 'Không thể tính lại lịch.');
    } finally {
      setLoading(false);
    }
  }, [selectedContract, schedules, setSchedules, setAllSchedulesMap, setSelectedContract, setContracts, showNotify]);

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
    setRateHistory(nextHistory);

    setNewAdjDate('');
    setNewAdjBaseRate('');
    setNewAdjMargin('');
    setNewAdjPenalty('');
    setNewAdjReason('');

    try {
      setLoading(true);
      const updatedContract: LoanContract = {
        ...selectedContract,
        RateHistory: nextHistory,
        BaseRate: base / 100,
        MarginRate: margin / 100,
        PenaltySurcharge: penalty,
      };

      const saved = await saveContractAPI(updatedContract);
      setSelectedContract(saved);

      setContracts(prev => prev.map(c => c.Id === saved.Id ? saved : c));

      if (schedules.length > 0) {
        const recalculated = recalculateSchedules(schedules, saved);
        await bulkSaveRepaymentSchedulesAPI(recalculated);
        setSchedules(recalculated);
        setAllSchedulesMap(prev => ({ ...prev, [saved.Id]: recalculated }));
      }

      showNotify('success', `Đã áp dụng quyết định điều chỉnh lãi suất từ ngày ${effectiveDate}`);
    } catch (err: any) {
      showNotify('error', err.message || 'Không thể lưu quyết định điều chỉnh lãi suất.');
    } finally {
      setLoading(false);
    }
  }, [selectedContract, newAdjBaseRate, newAdjMargin, newAdjPenalty, newAdjDate, newAdjReason, rateHistory, setContracts, schedules, setSchedules, setAllSchedulesMap, setSelectedContract, showNotify]);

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
