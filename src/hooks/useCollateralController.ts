import { belongsToCredit } from '../lib/creditCustomers';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { receiveCrmAppraisal } from '../lib/archiveAppraisalTransfer';
import { appraisalGradeOf, matchAppraisalAsset, type ArchiveAppraisalDraft } from '../lib/appraisalArchive';
import { fetchCollateralsStrictAPI, fetchCustomersStrictAPI, saveCollateralAPI, deleteCollateralAPI, fetchMortgageContractsAPI, fetchContractsStrictAPI, fetchAllCreditContractsAPI } from '../lib/api';
import { archivedCustomerIdSet, filterActiveCustomers, isCustomerArchived } from '../lib/customerStatus';
import { buildCollateralUsage, displayAppraisalStatus, isInAppraisalWorklist } from '../lib/collateralUsage';
import { fmtDate, parseMoneyInput, formatMoneyInput, todayIso } from '../lib/utils';
import { useSelectedCustomerId } from './useSelectedCustomerId';
import {
  defaultLtvForAssetType, getEffectiveLtv, isRestrictedAsset, collateralValue,
  maxLoanFromCollateral, totalUsableCapacity, appraisalExpiryDate,
} from '../lib/collateralMath';
import type { Collateral, CreditContract, Customer, LoanContract, MortgageContract } from '../types';
import { mortgagesOfCollateral } from '../lib/mortgageContract';
import { useConfirm } from '../context/ConfirmContext';
import { fetchCustomerClassificationAPI } from '../lib/api/customerClassificationApi';

export const COL_PAGE_SIZE = 10;

export function useCollateralController() {
  const scopedCustomerId = useSelectedCustomerId();
  const { key: locationKey, state: locationState, pathname, search } = useLocation();
  const navigate = useNavigate();
  const draft = locationState?.archiveAppraisal as ArchiveAppraisalDraft | undefined;
  useEffect(() => receiveCrmAppraisal(scopedCustomerId, archiveAppraisal => {
    navigate(pathname + search, { replace: true, state: { archiveAppraisal } });
  }), [scopedCustomerId, navigate, pathname, search]);
  const appliedDraft = useRef<string | undefined>(undefined);
  const [appraisalSource, setAppraisalSource] = useState<ArchiveAppraisalDraft | null>(null);
  const [collaterals, setCollaterals] = useState<Collateral[]>([]);
  const [mortgages, setMortgages] = useState<MortgageContract[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [depositOnlyIds, setDepositOnlyIds] = useState<ReadonlySet<number>>(new Set());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCollateral, setSelectedCollateral] = useState<Collateral | null>(null);
  const [formCollapsed, setFormCollapsed] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'expired' | 'expiring_soon' | 'valid' | 'missing'>('all');

  const [inputCustomerId, setInputCustomerId] = useState<number | ''>('');
  const [inputAssetCode, setInputAssetCode] = useState('');
  const [inputAssetType, setInputAssetType] = useState('BĐS - Loại 1');
  const [inputAddress, setInputAddress] = useState('');
  const [inputNewAddress, setInputNewAddress] = useState('');
  const [inputAppraisedValue, setInputAppraisedValue] = useState('');
  const [inputLtvPercent, setInputLtvPercent] = useState('80');
  const [inputAppraisalDate, setInputAppraisalDate] = useState('');
  const [inputAppraisalTenorMonths, setInputAppraisalTenorMonths] = useState<number>(12);
  const [inputAppraisalExpiryDate, setInputAppraisalExpiryDate] = useState('');

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [colPage, setColPage] = useState(1);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const showNotify = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), type === 'error' ? 8000 : 4000);
  }, []);

  const [usageSources, setUsageSources] = useState<{ loans: LoanContract[]; creditContracts: CreditContract[] } | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [colList, custList, mcs, loans, ccs] = await Promise.all([
        fetchCollateralsStrictAPI(),
        fetchCustomersStrictAPI({ includeArchived: true }),
        // Cột HĐTC chỉ để tham khảo: nạp lỗi thì bảng TSBĐ vẫn hiện, kèm thông báo cột có thể thiếu.
        fetchMortgageContractsAPI().catch(() => {
          showNotify('error', 'Không nạp được danh sách HĐTC; cột HĐTC có thể thiếu.');
          return null;
        }),
        // Thiếu KUNN/HĐTD thì không biết tài sản nào đã tất toán: giữ cảnh báo định giá như cũ và báo rõ
        fetchContractsStrictAPI().catch((err: Error) => {
          showNotify('error', `Không nạp được khoản vay nên chưa lọc được tài sản đã tất toán: ${err.message}`);
          return null;
        }),
        fetchAllCreditContractsAPI().catch((err: Error) => {
          showNotify('error', `Không nạp được HĐTD nên chưa lọc được tài sản đã tất toán: ${err.message}`);
          return null;
        }),
      ]);
      const archivedIds = archivedCustomerIdSet(custList);
      const activeCustomers = filterActiveCustomers(custList);
      const classifications = await fetchCustomerClassificationAPI(activeCustomers.map(customer => customer.Id));
      const depositOnly = new Set<number>();
      for (const [id, classification] of classifications) {
        if (!belongsToCredit(classification)) depositOnly.add(id);
      }
      setCollaterals(colList.filter(col => !archivedIds.has(col.CustomerId) && !isCustomerArchived(col.customer)));
      setCustomers(activeCustomers);
      setDepositOnlyIds(depositOnly);
      setMortgages(mcs ?? []);
      setUsageSources(loans && ccs && mcs ? { loans, creditContracts: ccs } : null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [showNotify]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const scopedCustomerEligible = customers.some(customer =>
    customer.Id === scopedCustomerId && !depositOnlyIds.has(customer.Id));
  useEffect(() => {
    setInputCustomerId(scopedCustomerEligible && scopedCustomerId !== null ? scopedCustomerId : '');
  }, [scopedCustomerId, scopedCustomerEligible]);

  const formCustomers = useMemo(() => customers.filter(customer =>
    !depositOnlyIds.has(customer.Id) || customer.Id === selectedCollateral?.CustomerId),
  [customers, depositOnlyIds, selectedCollateral?.CustomerId]);

  useEffect(() => {
    if (inputAppraisalDate && inputAppraisalTenorMonths) {
      const expiry = appraisalExpiryDate({ AppraisalDate: inputAppraisalDate, AppraisalTenorMonths: Number(inputAppraisalTenorMonths) });
      if (expiry) setInputAppraisalExpiryDate(fmtDate(expiry));
    } else {
      setInputAppraisalExpiryDate('');
    }
  }, [inputAppraisalDate, inputAppraisalTenorMonths]);

  const handleSelectRow = useCallback((c: Collateral) => {
    setAppraisalSource(null);
    setSelectedCollateral(c);
    setFormCollapsed(false);
    setInputCustomerId(c.CustomerId);
    setInputAssetCode(c.AssetCode || '');
    setInputAssetType(c.AssetType || 'Loại 1');
    setInputAddress(c.Address || '');
    setInputNewAddress(c.NewAddress ?? '');
    const val = collateralValue(c);
    setInputAppraisedValue(val ? formatMoneyInput(String(val)) : '');
    setInputLtvPercent(String(getEffectiveLtv(c)));
    setInputAppraisalDate(c.AppraisalDate || '');
    setInputAppraisalTenorMonths(c.AppraisalTenorMonths || 12);
    const exp = appraisalExpiryDate(c) || c.AppraisalExpiryDate;
    setInputAppraisalExpiryDate(exp ? fmtDate(exp) : '');
  }, []);

  const handleResetForm = useCallback(() => {
    setAppraisalSource(null);
    setSelectedCollateral(null);
    setInputCustomerId('');
    setInputAssetCode('');
    setInputAssetType('Loại 1');
    setInputAddress('');
    setInputNewAddress('');
    setInputAppraisedValue('');
    setInputLtvPercent('80');
    setInputAppraisalDate('');
    setInputAppraisalTenorMonths(12);
    setInputAppraisalExpiryDate('');
  }, []);

  useEffect(() => {
    if (loading || loadError || !draft || appliedDraft.current === locationKey ||
      draft.customerId !== scopedCustomerId || !formCustomers.some(customer => customer.Id === draft.customerId)) return;

    appliedDraft.current = locationKey;
    const existing = matchAppraisalAsset(draft, collaterals);
    if (existing) {
      handleSelectRow(existing);
    } else {
      handleResetForm();
      setInputCustomerId(draft.customerId);
      if (!draft.assetType) setInputAssetType('');
      setFormCollapsed(false);
    }

    if (draft.assetCode && (!existing || existing.AssetCode === draft.noticeNumber)) setInputAssetCode(draft.assetCode);
    const existingGrade = appraisalGradeOf(existing?.AssetType);
    const scannedGrade = appraisalGradeOf(draft.assetType);
    if (draft.assetType && draft.assetType !== existing?.AssetType && (!existingGrade || (scannedGrade && scannedGrade !== existingGrade))) {
      setInputAssetType(draft.assetType);
      setInputLtvPercent(String(defaultLtvForAssetType(draft.assetType)));
    }
    if (draft.address) setInputAddress(draft.address);
    if (draft.newAddress) setInputNewAddress(draft.newAddress);
    if (draft.appraisedValue) setInputAppraisedValue(formatMoneyInput(String(draft.appraisedValue)));
    if (draft.appraisalDate) setInputAppraisalDate(draft.appraisalDate);
    if (draft.tenorMonths) setInputAppraisalTenorMonths(draft.tenorMonths);
    setAppraisalSource(draft);
  }, [loading, loadError, draft, locationKey, scopedCustomerId, formCustomers, collaterals, handleSelectRow, handleResetForm]);

  const confirm = useConfirm();

  const handleDelete = useCallback(async (c: Collateral) => {
    const label = c.AssetCode || c.Address || `#${c.Id}`;
    const owner = customers.find(x => x.Id === c.CustomerId);
    const confirmed = await confirm({
      title: 'Xoá Tài sản bảo đảm',
      message: `XOÁ VĨNH VIỄN tài sản bảo đảm?\n\nMã TSĐB : ${label}\nChủ sở hữu: ${owner?.FullName || `ID #${c.CustomerId}`}\n\nHành động này KHÔNG THỂ hoàn tác.`,
      confirmText: 'Xoá TSBĐ',
      tone: 'danger',
    });
    if (!confirmed) return;

    setDeletingId(c.Id);
    try {
      await deleteCollateralAPI(c.Id);
      showNotify('success', 'Đã XOÁ thành công TSBĐ!');

      if (selectedCollateral?.Id === c.Id) handleResetForm();
      await fetchData();
    } catch (err: any) {
      showNotify('error', err.message || 'Lỗi xoá TSBĐ.');
    } finally {
      setDeletingId(null);
    }
  }, [confirm, customers, selectedCollateral, handleResetForm, fetchData, showNotify]);

  const handleSave = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (appraisalSource && appraisalSource.customerId !== inputCustomerId) {
      showNotify('error', 'Khách hàng phải khớp với hồ sơ đã quét.');
      return;
    }
    if (!formCustomers.some(customer => customer.Id === inputCustomerId)) {
      showNotify('error', 'Vui lòng chọn Khách hàng sở hữu TSBĐ!');
      return;
    }
    const valNum = parseMoneyInput(inputAppraisedValue);
    if (!valNum) {
      showNotify('error', 'Vui lòng nhập Giá trị định giá TSBĐ!');
      return;
    }

    const ltvNum = Number.isNaN(parseFloat(inputLtvPercent))
      ? defaultLtvForAssetType(inputAssetType)
      : parseFloat(inputLtvPercent);

    if (isRestrictedAsset(inputAssetType) && ltvNum > 0) {
      const confirmed = await confirm({
        title: 'Trình ngoại lệ — Cần phê duyệt',
        message: `Tài sản thuộc diện HẠN CHẾ NHẬN, tỷ lệ LTV theo chính sách là 0%.\nBạn đang gán LTV ${ltvNum}%, tương ứng hạn mức cho vay tối đa ${maxLoanFromCollateral({ AppraisedValue: valNum, LtvPercent: ltvNum, AssetType: inputAssetType }).toLocaleString('vi-VN')} VNĐ.\n\nChỉ tiếp tục khi đã có phê duyệt ngoại lệ của cấp có thẩm quyền.\nTrường hợp này sẽ được đánh dấu trên danh sách TSĐB.`,
        confirmText: 'Tiếp tục ghi nhận',
        tone: 'danger',
      });
      if (!confirmed) return;
    }

    let expiryDateIso: string | null = null;
    if (inputAppraisalDate && inputAppraisalTenorMonths) {
      expiryDateIso = appraisalExpiryDate({ AppraisalDate: inputAppraisalDate, AppraisalTenorMonths: Number(inputAppraisalTenorMonths) });
    }

    setLoading(true);
    try {
      const payload: Partial<Collateral> = {
        Id: selectedCollateral ? selectedCollateral.Id : undefined,
        CustomerId: Number(inputCustomerId),
        AssetCode: inputAssetCode.trim() || null,
        AssetType: inputAssetType,
        Address: inputAddress.trim() || null,
        ...(inputNewAddress.trim() || selectedCollateral?.NewAddress ? { NewAddress: inputNewAddress.trim() || null } : {}),
        AppraisedValue: valNum,
        Value: valNum,
        LtvPercent: ltvNum,
        AppraisalDate: inputAppraisalDate || null,
        AppraisalTenorMonths: inputAppraisalTenorMonths || 12,
        AppraisalExpiryDate: expiryDateIso,
      };

      await saveCollateralAPI(payload);
      if (appraisalSource) navigate(pathname + search, { replace: true, state: null });
      showNotify('success', selectedCollateral ? 'Đã CẬP NHẬT thành công TSBĐ!' : 'Đã TẠO MỚI thành công TSBĐ!');
      handleResetForm();
      fetchData();
    } catch (err: any) {
      showNotify('error', `Lỗi lưu TSBĐ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [
    formCustomers, inputCustomerId, inputAppraisedValue, inputLtvPercent, inputAssetType,
    inputAppraisalDate, inputAppraisalTenorMonths, selectedCollateral,
    inputAssetCode, inputAddress, inputNewAddress, appraisalSource, navigate, pathname, search, showNotify, handleResetForm, fetchData, confirm,
  ]);

  const usageOf = useMemo(
    () => (usageSources
      ? buildCollateralUsage({ ...usageSources, mortgages, today: todayIso() })
      : () => 'unlinked' as const),
    [usageSources, mortgages]
  );
  const statusOf = useCallback((c: Collateral) => displayAppraisalStatus(c, usageOf), [usageOf]);

  const customerScopedCollaterals = useMemo(
    () => collaterals.filter(col =>
      (scopedCustomerId === null || col.CustomerId === scopedCustomerId) &&
      isInAppraisalWorklist(usageOf(col.Id), depositOnlyIds.has(col.CustomerId), scopedCustomerId !== null)),
    [collaterals, depositOnlyIds, scopedCustomerId, usageOf]
  );

  const filteredCollaterals = useMemo(() => customerScopedCollaterals.filter(col => {
    const cust = customers.find(c => c.Id === col.CustomerId);
    const q = searchText.trim().toLowerCase();
    if (q) {
      const cif = (cust?.CifKh || '').toLowerCase();
      const name = (cust?.FullName || '').toLowerCase();
      const code = (col.AssetCode || '').toLowerCase();
      const addr = (col.Address || '').toLowerCase();
      const newAddr = (col.NewAddress || '').toLowerCase();
      if (!cif.includes(q) && !name.includes(q) && !code.includes(q) && !addr.includes(q) && !newAddr.includes(q)) return false;
    }
    if (statusFilter !== 'all') {
      const st = statusOf(col);
      if (statusFilter === 'expired' && st !== 'expired') return false;
      if (statusFilter === 'expiring_soon' && st !== 'expiring_soon') return false;
      if (statusFilter === 'missing' && st !== 'missing') return false;
      if (statusFilter === 'valid' && st !== 'valid') return false;
    }
    return true;
  }), [customerScopedCollaterals, customers, searchText, statusFilter, statusOf]);

  const totalPages = Math.ceil(filteredCollaterals.length / COL_PAGE_SIZE) || 1;
  const paginatedCollaterals = useMemo(() =>
    filteredCollaterals.slice((colPage - 1) * COL_PAGE_SIZE, colPage * COL_PAGE_SIZE),
    [filteredCollaterals, colPage]
  );

  useEffect(() => {
    if (colPage > totalPages) setColPage(totalPages);
  }, [colPage, totalPages]);

  const totalCollateralVal = useMemo(
    () => customerScopedCollaterals.reduce((sum, c) => sum + collateralValue(c), 0),
    [customerScopedCollaterals]
  );
  const totalMaxLoanVal = useMemo(
    () => totalUsableCapacity(customerScopedCollaterals),
    [customerScopedCollaterals]
  );
  const weightedLtvVal = totalCollateralVal > 0 ? (totalMaxLoanVal / totalCollateralVal) * 100 : 0;
  const mortgageNumbersOf = useCallback(
    (collateralId: number) => mortgagesOfCollateral(collateralId, mortgages).map(m => m.MortgageNumber),
    [mortgages]
  );

  const appraisalStatusCounts = useMemo(() => {
    const counts = { expired: 0, expiring_soon: 0, missing: 0 };
    for (const c of customerScopedCollaterals) {
      const st = statusOf(c);
      if (st === 'expired' || st === 'expiring_soon' || st === 'missing') counts[st] += 1;
    }
    return counts;
  }, [customerScopedCollaterals, statusOf]);

  return {
    customers,
    formCustomers,
    loading,
    loadError,
    statusOf,
    selectedCollateral,
    formCollapsed,
    setFormCollapsed,
    searchText,
    setSearchText,
    statusFilter,
    setStatusFilter,
    inputCustomerId,
    setInputCustomerId,
    inputAssetCode,
    setInputAssetCode,
    inputAssetType,
    setInputAssetType,
    inputAddress,
    setInputAddress,
    inputNewAddress,
    setInputNewAddress,
    appraisalSource,
    inputAppraisedValue,
    setInputAppraisedValue,
    inputLtvPercent,
    setInputLtvPercent,
    inputAppraisalDate,
    setInputAppraisalDate,
    inputAppraisalTenorMonths,
    setInputAppraisalTenorMonths,
    inputAppraisalExpiryDate,
    notification,
    setNotification,
    colPage,
    setColPage,
    deletingId,
    fetchData,
    showNotify,
    handleSelectRow,
    handleResetForm,
    handleDelete,
    handleSave,
    filteredCollaterals,
    paginatedCollaterals,
    mortgageNumbersOf,
    totalPages,
    customerScopedCollateralCount: customerScopedCollaterals.length,
    totalCollateralVal,
    totalMaxLoanVal,
    weightedLtvVal,
    appraisalStatusCounts,
  };
}
