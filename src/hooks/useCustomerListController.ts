import { belongsToCredit } from '../lib/creditCustomers';
import { normalizeIssuePlace } from '../lib/documentOptions';
import { onReportSaved } from '../lib/reports/reportRefresh';
import { identityDraft, identityFields } from '../lib/customerIdentity';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { Customer } from '../types';
import { fetchCustomersStrictAPI, saveCustomerAPI, deleteCustomerAPI, setCustomerArchivedAPI } from '../lib/api';
import {
  filterCustomersByStatus, countCustomersByStatus, isCustomerArchived, customerManagerCode,
  type CustomerStatusFilter,
} from '../lib/customerStatus';
import { validateCustomerForm, NATIONAL_ID_CCCD_LENGTH, PHONE_LENGTH,
  capDigits, capNumberList, normalizeNumberList, parseRawCustomerText,
} from '../lib/customerValidation';
import { useConfirm } from '../context/ConfirmContext';
import { useUserScope } from '../context/UserScopeContext';
import { useAuth } from '../context/AuthContext';
import { fetchCustomerClassificationAPI, type CustomerClassification } from '../lib/api/customerClassificationApi';
import { listLoanOfficersAPI } from '../lib/api/loanOfficerApi';
import { useDepositCustomerOfficers } from './useDepositCustomerOfficers';
import { useAssignedDepositCustomers } from './useAssignedDepositCustomers';

export type CustomerPortfolioTab = 'loan' | 'pledge' | 'deposit' | 'unclassified';

export function useCustomerListController(initialTab: CustomerPortfolioTab = 'loan', assignedOnly = false) {
  const { can } = useAuth();
  const { ownerScope, managedUsers } = useUserScope();
  const canAssignOwner = initialTab === 'loan' && can('customer.assign');
  // KH tạo mới mặc định thuộc tài khoản đang xem; để trống thì API gán cho chính người tạo
  const defaultOwnerId = ownerScope.kind === 'user' ? ownerScope.userId : '';
  const ownerOptions = useMemo(
    () => managedUsers.filter((u) => u.role !== 'unassigned' && u.role !== 'user_admin').map((u) => ({ userId: u.userId, fullName: u.fullName })),
    [managedUsers]
  );
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [classification, setClassification] = useState(new Map<number, CustomerClassification>());
  const [portfolioTab, setPortfolioTab] = useState<CustomerPortfolioTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestRef = useRef(0);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'basic' | 'khlq'>('basic');

  const [searchCif, setSearchCif] = useState('');
  const [searchName, setSearchName] = useState('');
  const [searchNationalId, setSearchNationalId] = useState('');
  const [managerCode, setManagerCode] = useState('');
  const isDeposit = portfolioTab === 'deposit';
  const deposit = useAssignedDepositCustomers(customers, isDeposit);
  const depositStaff = useDepositCustomerOfficers(deposit.customers, isDeposit);
  const selectPortfolioTab = (tab: CustomerPortfolioTab) => {
    if (tab === portfolioTab) return;
    if (tab === 'deposit' || portfolioTab === 'deposit') setManagerCode('');
    setPortfolioTab(tab);
  };

  const [inputCif, setInputCif] = useState('');
  const [inputFullName, setInputFullName] = useState('');
  const [inputNationalId, setInputNationalId] = useState('');
  const [inputIdCardIssueDate, setInputIdCardIssueDate] = useState('');
  const [inputIdCardIssuePlace, setInputIdCardIssuePlace] = useState('');
  const [inputPhone, setInputPhone] = useState('');
  const [inputEmail, setInputEmail] = useState('');
  const [identity, setIdentity] = useState(() => identityDraft());
  const [inputAddress, setInputAddress] = useState('');
  const [inputAccountNumber, setInputAccountNumber] = useState('');
  const [inputMaritalStatus, setInputMaritalStatus] = useState('Độc thân');

  const [inputCifKhlq, setInputCifKhlq] = useState('');
  const [inputKhlqRelationship, setInputKhlqRelationship] = useState('Không có KHLQ');
  const [inputSpouseName, setInputSpouseName] = useState('');
  const [inputSpouseNationalId, setInputSpouseNationalId] = useState('');
  const [inputSpousePhone, setInputSpousePhone] = useState('');
  const [inputSpouseAccountNumber, setInputSpouseAccountNumber] = useState('');
  const [inputKhlqAddress, setInputKhlqAddress] = useState('');
  const [inputOwnerId, setInputOwnerId] = useState('');
  const [inputOfficerCode, setInputOfficerCode] = useState('');

  const [statusFilter, setStatusFilter] = useState<CustomerStatusFilter>('active');
  const [archiving, setArchiving] = useState<number | null>(null);

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showNotify = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  }, []);

  const fetchCustomers = useCallback(async () => {
    const request = ++requestRef.current;
    if (assignedOnly) {
      setCustomers([]);
      setClassification(new Map());
      setLoadError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchCustomersStrictAPI({ includeArchived: true }, ownerScope);
      if (request !== requestRef.current) return;
      const groups = await fetchCustomerClassificationAPI(data.map(customer => customer.Id));
      if (request === requestRef.current) {
        setCustomers(data);
        setClassification(groups);
      }
    } catch (err) {
      if (request === requestRef.current) {
        setLoadError(err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err));
      }
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [ownerScope, assignedOnly]);

  useEffect(() => {
    const requestVersion = requestRef;
    void fetchCustomers();
    const stop = onReportSaved(change => {
      if (change.kind === 'kqkd' && change.deposits) void fetchCustomers();
    });
    return () => { stop(); requestVersion.current++; };
  }, [fetchCustomers]);

  const managerCodes = useMemo(
    () => [...new Set(customers.filter(c => {
      const info = classification.get(c.Id);
      return portfolioTab === 'pledge' ? info?.HasPledge : belongsToCredit(info);
    }).map(customerManagerCode).filter(Boolean))].sort(),
    [customers, classification, portfolioTab],
  );
  const filteredCustomers = useMemo(() => {
    const name = searchName.trim().toLocaleLowerCase('vi');
    const cif = searchCif.trim();
    return (isDeposit ? deposit.customers : customers).filter(c => {
      const info = classification.get(c.Id);
      const inPortfolio = portfolioTab === 'loan' ? info?.HasLoan
        : portfolioTab === 'pledge' ? info?.HasPledge
        : isDeposit ? info?.HasDeposit || deposit.assignedIds.includes(c.Id) : !info?.HasLoan && !info?.HasDeposit && !info?.HasPledge;
      const code = portfolioTab === 'deposit' ? depositStaff.byCustomer.get(c.Id)?.code : customerManagerCode(c);
      return inPortfolio && (!cif || c.CifKh?.includes(cif))
      && (!name || c.FullName?.toLocaleLowerCase('vi').includes(name))
      && (!searchNationalId || c.NationalId?.includes(searchNationalId))
      && (!managerCode || (managerCode === 'none' ? !code : code === managerCode));
    });
  }, [customers, classification, portfolioTab, isDeposit, deposit.customers, deposit.assignedIds, searchCif, searchName, searchNationalId, managerCode, depositStaff.byCustomer]);
  const statusCounts = useMemo(() => countCustomersByStatus(filteredCustomers), [filteredCustomers]);
  const visibleCustomers = useMemo(
    () => filterCustomersByStatus(filteredCustomers, statusFilter),
    [filteredCustomers, statusFilter],
  );

  const toggleArchived = useCallback(async (cus: Customer) => {
    const archived = isCustomerArchived(cus);
    setArchiving(cus.Id);
    try {
      const saved = await setCustomerArchivedAPI(cus.Id, !archived);
      setCustomers(prev => prev.map(c => (c.Id === cus.Id ? { ...c, ArchivedAt: saved.ArchivedAt } : c)));
      setSelectedCustomer(prev => prev?.Id === cus.Id ? { ...prev, ArchivedAt: saved.ArchivedAt } : prev);
      setIsDrawerOpen(false);
      showNotify('success', archived
        ? `Đã đưa hồ sơ ${cus.FullName} trở lại danh sách làm việc.`
        : `Đã lưu trữ hồ sơ ${cus.FullName}.`);
    } catch (err: any) {
      showNotify('error', err.message || 'Không đổi được trạng thái lưu trữ.');
    } finally {
      setArchiving(null);
    }
  }, [showNotify]);

  const clearForm = useCallback(() => {
    setSelectedCustomer(null);
    setInputCif('');
    setInputFullName('');
    setInputNationalId('');
    setInputIdCardIssueDate('');
    setInputIdCardIssuePlace('');
    setInputPhone('');
    setInputEmail('');
    setIdentity(identityDraft());
    setInputAddress('');
    setInputAccountNumber('');
    setInputMaritalStatus('Độc thân');
    setInputCifKhlq('');
    setInputKhlqRelationship('Không có KHLQ');
    setInputSpouseName('');
    setInputSpouseNationalId('');
    setInputSpousePhone('');
    setInputSpouseAccountNumber('');
    setInputKhlqAddress('');
    setInputOwnerId('');
    setInputOfficerCode('');
  }, []);

  const openDrawerForCreate = useCallback(() => {
    clearForm();
    setInputOwnerId(defaultOwnerId);
    setDrawerTab('basic');
    setIsDrawerOpen(true);
  }, [clearForm, defaultOwnerId]);

  const openDrawerForEdit = useCallback((cus: Customer) => {
    setSelectedCustomer(cus);
    setInputCif(cus.CifKh || '');
    setInputFullName(cus.FullName || '');
    setInputNationalId(cus.NationalId || '');
    const rawIssueDate = cus.IdCardIssueDate || '';
    setInputIdCardIssueDate(rawIssueDate.includes('T') ? rawIssueDate.split('T')[0] : rawIssueDate);
    setInputIdCardIssuePlace(normalizeIssuePlace(cus.IdCardIssuePlace));
    setInputPhone(cus.Phone || '');
    setInputEmail(cus.Email || '');
    setIdentity(identityDraft(cus));
    setInputAddress(cus.Address || '');
    setInputAccountNumber(cus.AccountNumber || '');
    setInputMaritalStatus(cus.MaritalStatus || 'Độc thân');
    setInputCifKhlq(cus.CifKhlq || '');
    setInputKhlqRelationship(cus.KhlqRelationship || (cus.MaritalStatus === 'Đã kết hôn' ? 'Vợ / Chồng' : 'Không có KHLQ'));
    setInputSpouseName(cus.SpouseName || '');
    setInputSpouseNationalId(cus.SpouseNationalId || '');
    setInputSpousePhone(cus.SpousePhone || '');
    setInputSpouseAccountNumber(cus.SpouseAccountNumber || '');
    setInputKhlqAddress(cus.KhlqAddress || '');
    setInputOwnerId(cus.OwnerId || '');
    setInputOfficerCode(cus.OfficerCode ?? '');
    setDrawerTab('basic');
    setIsDrawerOpen(true);
  }, []);

  const parseAndApplySnippet = useCallback((raw: string) => {
    const parsed = parseRawCustomerText(raw);
    let appliedCount = 0;
    if (parsed.cif) { setInputCif(parsed.cif); appliedCount++; }
    if (parsed.fullName) { setInputFullName(parsed.fullName.toUpperCase()); appliedCount++; }
    if (parsed.nationalId) { setInputNationalId(capDigits(parsed.nationalId, NATIONAL_ID_CCCD_LENGTH)); appliedCount++; }
    if (parsed.idCardIssueDate) { setInputIdCardIssueDate(parsed.idCardIssueDate); appliedCount++; }
    if (parsed.idCardIssuePlace) { setInputIdCardIssuePlace(normalizeIssuePlace(parsed.idCardIssuePlace)); appliedCount++; }
    if (parsed.phone) { setInputPhone(capNumberList(parsed.phone, PHONE_LENGTH)); appliedCount++; }
    if (parsed.email) { setInputEmail(parsed.email); appliedCount++; }
    if (parsed.accountNumber) { setInputAccountNumber(normalizeNumberList(parsed.accountNumber)); appliedCount++; }
    if (parsed.address) { setInputAddress(parsed.address); appliedCount++; }

    if (appliedCount > 0) {
      showNotify('success', `Đã tự động nhận diện và điền ${appliedCount} trường thông tin!`);
    } else {
      showNotify('error', 'Không nhận diện được định dạng thông tin từ văn bản.');
    }
  }, [showNotify]);

  const handleSaveCustomer = useCallback(async (e?: React.FormEvent, options?: { continueAdding?: boolean }) => {
    if (e) e.preventDefault();
    if (!inputCif.trim() || !inputFullName.trim()) {
      setDrawerTab('basic');
      showNotify('error', 'Mã CIF và Họ tên khách hàng là bắt buộc!');
      return;
    }

    if (inputKhlqRelationship === 'Không có KHLQ' && inputSpouseName.trim()) {
      setDrawerTab('khlq');
      showNotify('error', 'Chọn mối quan hệ với khách vay.');
      return;
    }
    if (inputMaritalStatus === 'Đã kết hôn' && inputKhlqRelationship === 'Vợ / Chồng' && !inputSpouseName.trim()) {
      setDrawerTab('khlq');
      showNotify('error', 'Trạng thái "Đã kết hôn" yêu cầu nhập Họ tên Vợ / Chồng!');
      return;
    }

    const loiSoLieu = validateCustomerForm({
      nationalId: inputNationalId,
      phone: inputPhone,
      spouseNationalId: inputSpouseNationalId,
      spousePhone: inputSpousePhone,
    });
    if (loiSoLieu.length > 0) {
      showNotify('error', loiSoLieu.join(' '));
      return;
    }

    const payload: Partial<Customer> = {
      Id: selectedCustomer?.Id,
      ProfileVersion: selectedCustomer?.ProfileVersion,
      CifKh: inputCif.trim(),
      FullName: inputFullName.trim().toUpperCase(),
      NationalId: inputNationalId.trim() || null,
      IdCardIssueDate: inputIdCardIssueDate.trim() || null,
      IdCardIssuePlace: inputIdCardIssuePlace.trim() || null,
      Phone: inputPhone.trim() || null,
      Email: inputEmail.trim() || null,
      ...identityFields(identity, inputAddress, inputKhlqAddress),
      Address: inputAddress.trim() || null,
      AccountNumber: inputAccountNumber.trim() || null,
      MaritalStatus: inputMaritalStatus,
      CifKhlq: inputCifKhlq.trim() || null,
      KhlqRelationship: inputKhlqRelationship || null,
      SpouseName: inputSpouseName.trim().toUpperCase() || null,
      SpouseNationalId: inputSpouseNationalId.trim() || null,
      SpousePhone: inputSpousePhone.trim() || null,
      SpouseAccountNumber: inputSpouseAccountNumber.trim() || null,
      KhlqAddress: inputKhlqAddress.trim() || null,
      // Chỉ người có quyền gán mới đổi được người phụ trách; để trống thì giữ nguyên
      ...(canAssignOwner && inputOwnerId ? { OwnerId: inputOwnerId } : {}),
    };

    try {
      if (canAssignOwner) {
        const code = inputOfficerCode.trim() || null;
        const ownerChanged = Boolean(inputOwnerId && inputOwnerId !== selectedCustomer?.OwnerId);
        if (code !== (selectedCustomer?.OfficerCode ?? null)) payload.OfficerCode = code;
        if (inputOwnerId && (ownerChanged || (!code && !selectedCustomer?.OfficerCode))) {
          const officer = (await listLoanOfficersAPI()).find(entry => entry.userId === inputOwnerId);
          if (officer) {
            payload.OfficerCode = code ?? officer.code;
            if (/^\d{1,9}$/.test(officer.code)) payload.ManagerCif = officer.code;
            else if (ownerChanged) payload.ManagerCif = null;
          } else if (ownerChanged) {
            payload.ManagerCif = null;
          }
        }
      }
      await saveCustomerAPI(payload);
      showNotify('success', selectedCustomer ? 'Đã CẬP NHẬT thành công hồ sơ!' : 'Đã TẠO MỚI thành công hồ sơ KH!');
      if (options?.continueAdding) {
        setDrawerTab('basic');
        clearForm();
        setInputOwnerId(defaultOwnerId);
      } else {
        setIsDrawerOpen(false);
        clearForm();
      }
      fetchCustomers();
    } catch (err: any) {
      showNotify('error', `Lỗi lưu trữ KH: ${err.message}`);
    }
  }, [
    inputCif, inputFullName, inputMaritalStatus, inputKhlqRelationship, inputSpouseName,
    inputNationalId, inputIdCardIssueDate, inputIdCardIssuePlace, inputPhone, inputSpouseNationalId, inputSpousePhone, selectedCustomer,
    identity, inputEmail, inputAddress, inputAccountNumber, inputCifKhlq, inputSpouseAccountNumber, inputKhlqAddress,
    inputOwnerId, inputOfficerCode, canAssignOwner, defaultOwnerId,
    showNotify, clearForm, fetchCustomers,
  ]);

  const confirm = useConfirm();

  const handleDeleteCustomer = useCallback(async () => {
    if (!selectedCustomer) return;
    if (!can('customer.deleteForever')) {
      showNotify('error', 'Chỉ Master Admin mới có quyền xóa vĩnh viễn khách hàng.');
      return;
    }
    const ok = await confirm({
      title: 'Xoá Khách hàng',
      message: `Bạn có chắc chắn muốn xoá Khách hàng "${selectedCustomer.FullName}" (CIF: ${selectedCustomer.CifKh})?`,
      confirmText: 'Xoá vĩnh viễn',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCustomerAPI(selectedCustomer.Id);
      showNotify('success', 'Đã xoá khách hàng thành công!');
      setIsDrawerOpen(false);
      clearForm();
      fetchCustomers();
    } catch (err: any) {
      showNotify('error', `Lỗi xoá khách hàng: ${err.message}`);
    }
  }, [selectedCustomer, can, showNotify, clearForm, fetchCustomers, confirm]);

  return {
    customers,
    classification,
    portfolioTab,
    setPortfolioTab: selectPortfolioTab,
    loading: loading || depositStaff.loading || deposit.loading,
    loadError: loadError || depositStaff.error || deposit.error,
    depositStaff,
    onDepositTransferred: (customer: Customer, code: string, name: string) => {
      depositStaff.transferred(customer.Id, code);
      showNotify('success', `Đã chuyển giao tiền gửi của ${customer.FullName} cho ${name}.`);
    },
    depositOnly: deposit.assignedOnly,
    managerCode,
    managerCodes,
    setManagerCode,
    selectedCustomer,
    isDrawerOpen,
    setIsDrawerOpen,
    drawerTab,
    setDrawerTab,
    searchCif,
    setSearchCif,
    searchName,
    setSearchName,
    searchNationalId,
    setSearchNationalId,
    formState: {
      inputCif, setInputCif: (v: string) => setInputCif(v.replace(/\s+/g, '')),
      inputFullName, setInputFullName: (v: string) => setInputFullName(v.toUpperCase()),
      inputNationalId, setInputNationalId: (v: string) => setInputNationalId(capDigits(v, NATIONAL_ID_CCCD_LENGTH)),
      inputIdCardIssueDate, setInputIdCardIssueDate,
      inputIdCardIssuePlace, setInputIdCardIssuePlace,
      inputPhone, setInputPhone: (v: string) => setInputPhone(capNumberList(v, PHONE_LENGTH)),
      inputEmail, setInputEmail,
      identity, setIdentity,
      inputAddress, setInputAddress,
      inputAccountNumber, setInputAccountNumber: (v: string) => setInputAccountNumber(normalizeNumberList(v)),
      inputMaritalStatus, setInputMaritalStatus: (v: string) => {
        setInputMaritalStatus(v);
        if (v === 'Đã kết hôn' && inputKhlqRelationship === 'Không có KHLQ') {
          setInputKhlqRelationship('Vợ / Chồng');
        } else if (v === 'Độc thân' && inputKhlqRelationship === 'Vợ / Chồng') {
          setInputKhlqRelationship('Không có KHLQ');
        }
      },
      inputCifKhlq, setInputCifKhlq: (v: string) => setInputCifKhlq(v.replace(/\s+/g, '')),
      inputKhlqRelationship, setInputKhlqRelationship,
      inputSpouseName, setInputSpouseName: (v: string) => setInputSpouseName(v.toUpperCase()),
      inputSpouseNationalId, setInputSpouseNationalId: (v: string) => setInputSpouseNationalId(capDigits(v, NATIONAL_ID_CCCD_LENGTH)),
      inputSpousePhone, setInputSpousePhone: (v: string) => setInputSpousePhone(capNumberList(v, PHONE_LENGTH)),
      inputSpouseAccountNumber, setInputSpouseAccountNumber: (v: string) => setInputSpouseAccountNumber(normalizeNumberList(v)),
      inputKhlqAddress, setInputKhlqAddress,
      inputOwnerId,
      setInputOwnerId: (value: string) => {
        setInputOwnerId(value);
        setInputOfficerCode(!value || value === selectedCustomer?.OwnerId ? selectedCustomer?.OfficerCode ?? '' : '');
      },
      inputOfficerCode, setInputOfficerCode,
      canAssignOwner,
      ownerOptions,
    },
    statusFilter,
    setStatusFilter,
    statusCounts,
    visibleCustomers,
    archiving,
    notification,
    setNotification,
    fetchCustomers,
    toggleArchived,
    openDrawerForCreate,
    openDrawerForEdit,
    handleSaveCustomer,
    handleDeleteCustomer,
    parseAndApplySnippet,
  };
}
