import { approvalError } from '../lib/approvalExtension';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { contractCandidates, contractReview, type ContractDraft } from '../lib/contractIntake';
import { receiveCrmContract } from '../lib/archiveAppraisalTransfer';
import { useLocation, useNavigate } from 'react-router';
import type { Customer, CreditContract, LoanContract, Collateral, RepaymentSchedule, MortgageContract } from '../types';
import {
  fetchContractsByCustomerAPI,
  fetchCreditContractsByCustomerAPI, saveCreditContractAPI,
  deleteCreditContractAPI, countKunnOfCreditContractAPI,
  fetchCollateralsByCustomerAPI, fetchRepaymentSchedulesAPI, fetchMortgageContractsAPI,
} from '../lib/api';
import { useBorrowerDirectory } from './useCustomerProductDirectory';
import { customerPath } from '../lib/customerRoutes';
import { useSelectedCustomerId, useCustomerNavigate } from './useSelectedCustomerId';
import { todayIso, parseMoneyInput, formatMoneyInput } from '../lib/utils';
import { summarizeCreditContracts, canCloseCreditContract, isKunnSettled, kunnsOfCreditContract } from '../lib/creditContract';
import { parseCollateralIds } from '../lib/creditLimit';
import { mortgagesOfCreditContract } from '../lib/mortgageContract';
import { hdtdListState, renewalCandidates, renewalError } from '../lib/hdtdRenewal';
import { customerCreditCapacity } from '../lib/creditCapacity';
import { buildCollateralUsage } from '../lib/collateralUsage';
import { addMonthsToDate, computeOutstandingBalance } from '../lib/loanMath';
import { totalUsableCapacity } from '../lib/collateralMath';
import { allowedPurposes, CREDIT_CONTRACT_LOAN_METHODS } from '../lib/loanProductRules';
import { useConfirm } from '../context/ConfirmContext';


export function useCreditContractController() {
  const navigate = useNavigate();
  const location = useLocation();
  const [draft, setDraft] = useState<ContractDraft>();
  const [review, setReview] = useState<string[]>();
  const [mortgageError, setMortgageError] = useState('');
  const selectedCustomerId = useSelectedCustomerId();
  const setSelectedCustomerId = useCustomerNavigate();

  useEffect(() => receiveCrmContract(selectedCustomerId, setDraft), [selectedCustomerId]);
  const directory = useBorrowerDirectory();
  const reloadDirectory = directory.reload;
  const allCustomers = directory.customers;
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [contracts, setContracts] = useState<CreditContract[]>([]);
  const [kunns, setKunns] = useState<LoanContract[]>([]);
  const [collaterals, setCollaterals] = useState<Collateral[]>([]);
  const [mortgages, setMortgages] = useState<MortgageContract[]>([]);
  const [schedulesMap, setSchedulesMap] = useState<Record<number, RepaymentSchedule[]>>({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notify, setNotify] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CreditContract | null>(null);
  const [form, setForm] = useState<Partial<CreditContract>>({});
  const [formAmount, setFormAmount] = useState('');
  const [formApprovalAmount, setFormApprovalAmount] = useState('');
  const [useSharedApproval, setUseSharedApproval] = useState(false);
  const [selectedCollateralIds, setSelectedCollateralIds] = useState<number[]>([]);
  const [showSettled, setShowSettled] = useState(false);
  const [showRenewed, setShowRenewed] = useState(false);

  const today = todayIso();

  const showNotify = useCallback((type: 'success' | 'error', message: string) => {
    setNotify({ type, message });
    setTimeout(() => setNotify(null), 5000);
  }, []);


  const loadTokenRef = useRef(0);
  const notifiedInvalidIdRef = useRef<number | null>(null);
  const hydratedEndDateKeyRef = useRef<string | null>(null);

  const loadCustomer = useCallback(async (c: Customer | null) => {
    const token = ++loadTokenRef.current;
    setCustomer(c);
    setShowForm(false);
    setEditing(null);
    setLoadError(null);
    setMortgageError('');
    setReview(undefined);
    setContracts([]); setKunns([]); setCollaterals([]); setMortgages([]); setSchedulesMap({});
    setLoading(c !== null);
    if (!c) return;
    try {
      const [ccs, ks, cols, mcs] = await Promise.all([
        fetchCreditContractsByCustomerAPI(c.Id),
        fetchContractsByCustomerAPI(c.Id),
        fetchCollateralsByCustomerAPI(c.Id, true),
        // Dòng HĐTC chỉ để tham khảo: nạp lỗi thì màn HĐTD vẫn chạy, kèm thông báo dòng này có thể thiếu.
        fetchMortgageContractsAPI(c.Id).catch(err => {
          const message = err instanceof Error ? err.message : String(err);
          if (loadTokenRef.current === token) {
            setMortgageError(message);
            showNotify('error', message.startsWith('Không nạp được danh sách HĐTC') ? message : 'Không nạp được danh sách HĐTC: ' + message);
          }
          return [] as MortgageContract[];
        }),
      ]);
      if (loadTokenRef.current !== token) return;
      setContracts(ccs);
      setKunns(ks);
      setCollaterals(cols);
      setMortgages(mcs);

      const map: Record<number, RepaymentSchedule[]> = {};
      const failed: string[] = [];
      let firstError = '';
      await Promise.all(ks.map(async k => {
        try {
          map[k.Id] = await fetchRepaymentSchedulesAPI(k.Id);
        } catch (err) {
          failed.push(k.ContractNumber);
          firstError ||= err instanceof Error ? err.message : String(err);
        }
      }));
      if (loadTokenRef.current !== token) return;
      setSchedulesMap(map);
      if (failed.length > 0) showNotify('error', `Chưa nạp được lịch trả nợ của ${failed.join(', ')}: ${firstError}`);
    } catch (err) {
      if (loadTokenRef.current !== token) return;
      setContracts([]); setKunns([]); setCollaterals([]); setMortgages([]); setSchedulesMap({});
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      if (loadTokenRef.current === token) setLoading(false);
    }
  }, [showNotify]);

  useEffect(() => {
    if (directory.loading || (directory.error && allCustomers.length === 0)) return;
    if (selectedCustomerId === null) {
      if (customer !== null) loadCustomer(null);
      notifiedInvalidIdRef.current = null;
      return;
    }
    if (selectedCustomerId !== customer?.Id) {
      const c = allCustomers.find(x => x.Id === selectedCustomerId);
      if (c) {
        notifiedInvalidIdRef.current = null;
        loadCustomer(c);
      } else if (notifiedInvalidIdRef.current !== selectedCustomerId) {
        notifiedInvalidIdRef.current = selectedCustomerId;
        loadCustomer(null);
        showNotify('error', 'Không tìm thấy khách hàng hoặc bạn không có quyền truy cập.');
      }
    }
  }, [directory.loading, directory.error, selectedCustomerId, allCustomers, customer, loadCustomer, showNotify]);

  useEffect(() => {
    if (review || !form.ContractStartDate || !form.LoanTenorMonths) return;
    const key = `${form.ContractStartDate}|${form.LoanTenorMonths}`;
    if (hydratedEndDateKeyRef.current === key) return;
    hydratedEndDateKeyRef.current = null;
    const calculatedEnd = addMonthsToDate(form.ContractStartDate, form.LoanTenorMonths);
    if (calculatedEnd) {
      setForm(prev => prev.ContractEndDate === calculatedEnd ? prev : { ...prev, ContractEndDate: calculatedEnd });
    }
  }, [form.ContractStartDate, form.LoanTenorMonths, review]);

  const outstandingOf = useCallback(
    (k: LoanContract) => computeOutstandingBalance(schedulesMap[k.Id], k),
    [schedulesMap]
  );

  const summaries = useMemo(
    () => summarizeCreditContracts(contracts, kunns, {
      getOutstanding: outstandingOf,
      today: today,
    }),
    [contracts, kunns, outstandingOf, today]
  );

  const visibleSummaries = useMemo(
    () => summaries.filter(s => {
      const state = hdtdListState(s);
      return state === 'open' || (state === 'renewed' && showRenewed) || (state === 'settled' && showSettled);
    }),
    [summaries, showSettled, showRenewed]
  );

  const creditCapacity = useMemo(() => customerCreditCapacity(
    summaries,
    collaterals,
    buildCollateralUsage({ loans: kunns, creditContracts: contracts, mortgages, today }),
    today,
  ), [summaries, collaterals, kunns, contracts, mortgages, today]);

  const closedCount = useMemo(() => summaries.filter(s => hdtdListState(s) === 'settled').length, [summaries]);
  const renewedCount = useMemo(() => summaries.filter(s => hdtdListState(s) === 'renewed').length, [summaries]);

  const contractIds = useMemo(() => new Set(contracts.map(cc => cc.Id)), [contracts]);

  const closeCheck = useMemo(
    () => editing
      ? canCloseCreditContract(editing, kunns, contractIds)
      : { allowed: true, unsettledKunnNumbers: [] },
    [editing, kunns, contractIds]
  );

  const renewalOptions = useMemo(
    () => renewalCandidates(contracts, editing?.Id, form.ContractStartDate),
    [contracts, editing, form.ContractStartDate],
  );

  const openNew = useCallback(() => {
    setReview(undefined);
    hydratedEndDateKeyRef.current = null;
    setEditing(null);
    setForm({
      CustomerId: customer?.Id,
      LoanMethod: CREDIT_CONTRACT_LOAN_METHODS[0],
      LoanTenorMonths: 12,
      IsClosed: false,
      IsUnsecured: false,
    });
    setFormAmount('');
    setFormApprovalAmount('');
    setUseSharedApproval(false);
    setSelectedCollateralIds([]);
    setShowForm(true);
  }, [customer]);

  const openEdit = useCallback((cc: CreditContract) => {
    setReview(undefined);
    hydratedEndDateKeyRef.current = cc.ContractEndDate
      ? `${cc.ContractStartDate ?? ''}|${cc.LoanTenorMonths ?? ''}`
      : null;
    setEditing(cc);
    setForm({ ...cc });
    setFormAmount(cc.ContractAmount ? formatMoneyInput(String(cc.ContractAmount)) : '');
    setFormApprovalAmount(cc.ApprovalAmount ? formatMoneyInput(String(cc.ApprovalAmount)) : '');
    setUseSharedApproval(!!(cc.ApprovalCode || '').trim());
    setSelectedCollateralIds(
      (cc.CollateralIds || '').split(',').map(x => parseInt(x.trim(), 10)).filter(n => !isNaN(n))
    );
    setShowForm(true);
  }, []);

  useEffect(() => {
    if (!draft || loading || loadError || !customer || customer.Id !== selectedCustomerId || draft.customerId !== customer.Id) return;
    setDraft(undefined);
    navigate(location.pathname + location.search, { replace: true });
    try {
      if (mortgageError) throw new Error(mortgageError);
      const doc = draft.document;
      if (!contractCandidates(doc, [customer], contracts).length) throw new Error('Thông tin bên vay không còn khớp.');
      const { existing, fields, selected, warnings } = contractReview(doc, customer.Id, contracts, mortgages, collaterals);
      if (existing) openEdit(existing);
      else openNew();
      const next = { CustomerId: customer.Id, IsClosed: false, IsUnsecured: false, ...existing, ...fields };
      hydratedEndDateKeyRef.current = (next.ContractStartDate ?? '') + '|' + (next.LoanTenorMonths ?? '');
      setForm(next);
      setFormAmount(next.ContractAmount ? formatMoneyInput(String(next.ContractAmount)) : '');
      setSelectedCollateralIds(selected);
      setReview([
        customer.FullName + ' · CIF ' + customer.CifKh,
        ...(doc.signed ? ['Ngày ký ' + doc.signed.split('-').reverse().join('/')] : []),
        ...doc.mortgages.map(m => 'HĐTC ' + m.number),
        ...warnings,
      ]);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    }
  }, [draft, customer, selectedCustomerId, loading, loadError, mortgageError, contracts, mortgages,
    collaterals, openNew, openEdit, navigate, location.pathname, location.search]);

  const handleSave = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;

    if (review && (!parseMoneyInput(formAmount) || !form.LoanTenorMonths)) {
      showNotify('error', 'Kiểm tra số tiền và thời hạn HĐTD.');
      return;
    }
    const hdtd = (form.HdtdNumber || '').trim();
    if (!hdtd) {
      showNotify('error', 'Nhập số HĐTD.');
      return;
    }
    if (form.IsUnsecured !== true && selectedCollateralIds.length === 0) {
      showNotify('error', 'Chọn ít nhất 01 tài sản bảo đảm cho HĐTD.');
      return;
    }
    if (form.IsUnsecured === true && editing && (
      mortgagesOfCreditContract(editing.Id, mortgages).length > 0 ||
      kunnsOfCreditContract(editing, kunns, contractIds).some(k => !isKunnSettled(k) && parseCollateralIds(k).length > 0)
    )) {
      showNotify('error', 'HĐTD còn liên kết hợp đồng thế chấp hoặc KUNN đang bảo đảm bằng tài sản.');
      return;
    }
    const approvalProblem = approvalError(form);
    if (approvalProblem) {
      showNotify('error', approvalProblem);
      return;
    }
    const renewProblem = renewalError(contracts, editing?.Id, form.ContractStartDate, form.RenewsCreditContractId);
    if (renewProblem) {
      showNotify('error', renewProblem);
      return;
    }
    if (form.IsClosed && editing) {
      const check = canCloseCreditContract(editing, kunns, contractIds);
      if (!check.allowed) {
        showNotify('error',
          `Chưa tất toán: ${check.unsettledKunnNumbers.join(', ')}.`);
        return;
      }
    }

    setLoading(true);
    try {
      const payload: Partial<CreditContract> = {
        ...form,
        Id: editing?.Id,
        CustomerId: customer.Id,
        HdtdNumber: hdtd,
        InitialApprovalEndDate: form.InitialApprovalEndDate || null,
        ContractAmount: parseMoneyInput(formAmount) || null,
        ApprovalCode: useSharedApproval ? (form.ApprovalCode || '').trim() || null : null,
        ApprovalAmount: useSharedApproval ? (parseMoneyInput(formApprovalAmount) || null) : null,
        IsUnsecured: form.IsUnsecured === true,
        CollateralIds: form.IsUnsecured === true ? null : selectedCollateralIds.join(','),
      };
      await saveCreditContractAPI(payload);
      reloadDirectory();
      showNotify('success', editing ? 'Đã cập nhật HĐTD.' : 'Đã tạo HĐTD mới.');
      setShowForm(false);
      await loadCustomer(customer);
    } catch (err: any) {
      showNotify('error', err.message || 'Không lưu được HĐTD.');
    } finally {
      setLoading(false);
    }
  }, [review, customer, form, selectedCollateralIds, editing, kunns, contracts, contractIds, mortgages, formAmount, useSharedApproval, formApprovalAmount, showNotify, loadCustomer, reloadDirectory]);

  const confirm = useConfirm();

  const handleDelete = useCallback(async (cc: CreditContract) => {
    let n = 0;
    try {
      n = await countKunnOfCreditContractAPI(cc.Id);
    } catch (err) {
      showNotify('error', err instanceof Error ? err.message : 'Không kiểm tra được danh sách KUNN của HĐTD.');
      return;
    }
    if (n > 0) {
      showNotify('error', `HĐTD ${cc.HdtdNumber} còn ${n} KUNN. Xoá KUNN trước.`);
      return;
    }
    const ok = await confirm({
      title: 'Xoá Hợp đồng tín dụng',
      message: `Xoá HĐTD "${cc.HdtdNumber}"?\nHành động này không thể hoàn tác.`,
      confirmText: 'Xoá HĐTD',
      tone: 'danger',
    });
    if (!ok) return;
    setLoading(true);
    try {
      await deleteCreditContractAPI(cc.Id);
      reloadDirectory();
      showNotify('success', `Đã xoá HĐTD ${cc.HdtdNumber}`);
      await loadCustomer(customer);
    } catch (err: any) {
      showNotify('error', err.message || 'Không xoá được HĐTD.');
    } finally {
      setLoading(false);
    }
  }, [confirm, showNotify, customer, loadCustomer, reloadDirectory]);

  const handleToggleCloseContract = useCallback(async (cc: CreditContract) => {
    if (!customer) return;
    const isClosing = !cc.IsClosed;
    if (isClosing) {
      const check = canCloseCreditContract(cc, kunns, contractIds);
      if (!check.allowed) {
        showNotify('error', `Chưa thể tất toán: Còn KUNN chưa tất toán: ${check.unsettledKunnNumbers.join(', ')}.`);
        return;
      }
      const ok = await confirm({
        title: 'Tất toán Hợp đồng tín dụng',
        message: `Xác nhận tất toán và đóng HĐTD "${cc.HdtdNumber}"?\nHĐTD sau khi đóng sẽ không thể giải ngân thêm KUNN mới.`,
        confirmText: 'Tất toán HĐTD',
        tone: 'primary',
      });
      if (!ok) return;
    } else {
      const ok = await confirm({
        title: 'Mở lại Hợp đồng tín dụng',
        message: `Mở lại hiệu lực cho HĐTD "${cc.HdtdNumber}"?`,
        confirmText: 'Mở lại HĐTD',
        tone: 'primary',
      });
      if (!ok) return;
    }

    setLoading(true);
    try {
      await saveCreditContractAPI({
        ...cc,
        IsClosed: isClosing,
      });
      reloadDirectory();
      showNotify('success', isClosing ? `Đã tất toán HĐTD ${cc.HdtdNumber}` : `Đã mở lại HĐTD ${cc.HdtdNumber}`);
      await loadCustomer(customer);
    } catch (err: any) {
      showNotify('error', err.message || 'Không thể cập nhật trạng thái HĐTD.');
    } finally {
      setLoading(false);
    }
  }, [customer, kunns, contractIds, confirm, showNotify, loadCustomer, reloadDirectory]);

  const purposeOptions = useMemo(() => allowedPurposes(form.LoanMethod), [form.LoanMethod]);

  const tongKhaNangBaoDam = useMemo(
    () => totalUsableCapacity(collaterals.filter(c => selectedCollateralIds.includes(c.Id)), today),
    [collaterals, selectedCollateralIds, today]
  );

  const vuotKhaNangBaoDam = form.IsUnsecured !== true
    && selectedCollateralIds.length > 0
    && parseMoneyInput(formAmount) > tongKhaNangBaoDam;

  const handleDisburseRequest = useCallback((cc: CreditContract) => {
    if (!customer) return;
    navigate(`${customerPath('loans', customer.Id)}?disburse=${cc.Id}`);
  }, [customer, navigate]);

  const getKunnsForContract = useCallback(
    (cc: CreditContract) => kunnsOfCreditContract(cc, kunns, contractIds),
    [kunns, contractIds]
  );

  return {
    directory,
    customer,
    contracts,
    kunns,
    collaterals,
    mortgages,
    schedulesMap,
    loading,
    loadError,
    notify,
    setNotify,
    review,
    showForm,
    setShowForm,
    editing,
    form,
    setForm,
    formAmount,
    setFormAmount,
    formApprovalAmount,
    setFormApprovalAmount,
    useSharedApproval,
    setUseSharedApproval,
    selectedCollateralIds,
    setSelectedCollateralIds,
    showSettled,
    setShowSettled,
    showRenewed,
    setShowRenewed,
    renewedCount,
    summaries,
    visibleSummaries,
    closedCount,
    closeCheck,
    renewalOptions,
    today,
    purposeOptions,
    tongKhaNangBaoDam,
    vuotKhaNangBaoDam,
    creditCapacity,
    setSelectedCustomerId,
    handleDisburseRequest,
    loadCustomer,
    openNew,
    openEdit,
    handleSave,
    onExtended: (updated: CreditContract) => {
      setContracts(current => current.map(c => c.Id === updated.Id ? updated : c));
      showNotify('success', 'Đã gia hạn phê duyệt.');
    },
    handleDelete,
    handleToggleCloseContract,
    getKunnsForContract,
    outstandingOf,
  };
}
