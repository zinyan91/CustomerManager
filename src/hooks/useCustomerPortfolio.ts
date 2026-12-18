import { useLayoutEffect, useEffectEvent, useCallback, useEffect, useRef, useState } from 'react';
import type { Collateral, CardContract, CreditContract, Customer, LoanContract, RepaymentSchedule } from '../types';
import {
  fetchCollateralsByCustomerAPI, fetchContractsByCustomerAPI, fetchCreditContractsByCustomerAPI,
  fetchCardContractsByCustomerAPI,
  fetchCustomersAPI, fetchRepaymentSchedulesAPI,
} from '../lib/api';
import { useBorrowerDirectory } from './useCustomerProductDirectory';
import { findBorrowerByContractNumber } from '../lib/api/borrowerContractSearch';

interface UseCustomerPortfolioParams {
  selectedCustomerId: number | null;
  setSelectedCustomerId: (id: number) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onCustomerChanged: () => void;
  onContractOpened: (contract: LoanContract) => void;
  onContractClosed: () => void;
}

export function useCustomerPortfolio({
  selectedCustomerId, setSelectedCustomerId,
  onNotify, onCustomerChanged, onContractOpened, onContractClosed,
}: UseCustomerPortfolioParams) {
  const [searchCif, setSearchCif] = useState('');
  const [searchName, setSearchName] = useState('');
  const [searchContract, setSearchContract] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const directory = useBorrowerDirectory();
  const allCustomers = directory.customers;

  const [foundCustomer, setFoundCustomer] = useState<Customer | null>(null);
  const [creditContracts, setCreditContracts] = useState<CreditContract[]>([]);
  const [contracts, setContracts] = useState<LoanContract[]>([]);
  const [collaterals, setCollaterals] = useState<Collateral[]>([]);
  const [cards, setCards] = useState<CardContract[]>([]);
  const [selectedContract, setSelectedContract] = useState<LoanContract | null>(null);
  const [schedules, setSchedules] = useState<RepaymentSchedule[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [allSchedulesMap, setAllSchedulesMap] = useState<Record<number, RepaymentSchedule[]>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [schedulesLoadError, setSchedulesLoadError] = useState<string | null>(null);
  const contractTokenRef = useRef(0);
  const cancelContractLoad = useCallback(() => { contractTokenRef.current++; }, []);

  const syncCustomer = useEffectEvent((id?: number) => {
    onCustomerChanged();
    if (id && selectedCustomerId !== id) setSelectedCustomerId(id);
  });
  const reportLoadError = useEffectEvent((message: string) => onNotify('error', message));

  useLayoutEffect(() => {
    setSchedules([]);
    contractTokenRef.current++;
    setScheduleError(null);
    setScheduleLoading(false);
    setCreditContracts([]);
    setAllSchedulesMap({});
    setSelectedContract(null);
    syncCustomer(foundCustomer?.Id);
    return cancelContractLoad;
  }, [foundCustomer?.Id, cancelContractLoad]);

  useEffect(() => {
    const id = foundCustomer?.Id;
    if (!id) return;
    let canceled = false;
    fetchCreditContractsByCustomerAPI(id).then(rows => {
      if (!canceled) setCreditContracts(rows);
    }).catch(error => {
      if (canceled) return;
      const message = error instanceof Error ? error.message : String(error);
      setLoadError(message);
      reportLoadError(message);
    });
    return () => { canceled = true; };
  }, [foundCustomer?.Id]);

  const pickTokenRef = useRef(0);

  const loadAllSchedulesForContracts = async (cons: LoanContract[], token: number) => {
    const map: Record<number, RepaymentSchedule[]> = {};
    const failed: Array<{ contract: LoanContract; message: string }> = [];
    setSchedulesLoadError(null);
    await Promise.all(cons.map(async (c) => {
      try {
        map[c.Id] = await fetchRepaymentSchedulesAPI(c.Id);
      } catch (error) {
        failed.push({ contract: c, message: error instanceof Error ? error.message : String(error) });
      }
    }));
    if (pickTokenRef.current !== token) return;
    setAllSchedulesMap(map);
    if (failed.length > 0) {
      setSchedulesLoadError(`Chưa nạp được lịch trả nợ của ${failed.map(f => f.contract.ContractNumber).join(', ')}: ${failed[0].message}`);
    }
  };

  const pickCustomer = async (c: Customer) => {
    const token = ++pickTokenRef.current;
    setCustomerLoading(true);
    setSearchCif(c.CifKh);
    setSearchName('');
    setSearchContract('');
    setFoundCustomer(c);
    setContracts([]);
    setSelectedContract(null);
    setLoadError(null);
    setSchedulesLoadError(null);

    try {
      const [cons, cols, crds] = await Promise.all([
        fetchContractsByCustomerAPI(c.Id),
        fetchCollateralsByCustomerAPI(c.Id),
        fetchCardContractsByCustomerAPI(c.Id),
      ]);
      if (pickTokenRef.current !== token) return;
      setContracts(cons);
      setCollaterals(cols);
      setCards(crds);
      loadAllSchedulesForContracts(cons, token);
    } catch (error) {
      if (pickTokenRef.current !== token) return;
      const message = error instanceof Error ? error.message : String(error);
      setLoadError(message);
      onNotify('error', message);
    } finally {
      if (pickTokenRef.current === token) setCustomerLoading(false);
    }
  };

  const previousCustomerId = useRef(selectedCustomerId);
  const applyCustomerSelection = useEffectEvent(() => {
    const previous = previousCustomerId.current;
    previousCustomerId.current = selectedCustomerId;
    if (selectedCustomerId === null) {
      if (previous !== null) clearSearch();
      return;
    }
    if (allCustomers.length === 0) return;
    if (foundCustomer?.Id === selectedCustomerId) return;
    const c = allCustomers.find(x => x.Id === selectedCustomerId);
    if (c) {
      pickCustomer(c);
    } else {
      pickTokenRef.current++;
      setCustomerLoading(false);
      setFoundCustomer(null);
      setContracts([]);
      setCollaterals([]);
      setCards([]);
      onNotify('error', 'Không tìm thấy khách hàng hoặc bạn không có quyền truy cập.');
    }
  });
  useEffect(() => { applyCustomerSelection(); }, [selectedCustomerId, allCustomers]);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCif.trim() && !searchName.trim() && !searchContract.trim()) {
      onNotify('error', 'Nhập ít nhất một thông tin để tìm kiếm.');
      return;
    }
    const token = ++pickTokenRef.current;
    setIsSearching(true);
    setFoundCustomer(null);
    setContracts([]);
    setCollaterals([]);
    setCards([]);
    setSelectedContract(null);
    setLoadError(null);
    setSchedulesLoadError(null);

    try {
      let customers: Customer[] = [];
      if (searchCif.trim()) {
        customers = await fetchCustomersAPI({ cif: searchCif.trim() });
      } else if (searchName.trim()) {
        customers = await fetchCustomersAPI({ name: searchName.trim() });
      }

      const options = new Set(directory.options.map(c => c.Id));
      let matchedCustomer = customers.find(c => options.has(c.Id)) ?? null;

      if (!matchedCustomer && searchContract.trim()) {
        matchedCustomer = await findBorrowerByContractNumber(directory.options, searchContract, () => pickTokenRef.current === token);
      }

      if (pickTokenRef.current !== token) return;

      if (!matchedCustomer) {
        onNotify('error', 'Không tìm thấy khách hàng phù hợp.');
      } else {
        setFoundCustomer(matchedCustomer);
        setSearchCif(matchedCustomer.CifKh);
        setSearchName('');
        const [cons, cols, crds] = await Promise.all([
          fetchContractsByCustomerAPI(matchedCustomer.Id),
          fetchCollateralsByCustomerAPI(matchedCustomer.Id),
          fetchCardContractsByCustomerAPI(matchedCustomer.Id),
        ]);
        if (pickTokenRef.current !== token) return;
        setContracts(cons);
        setCollaterals(cols);
        setCards(crds);
        loadAllSchedulesForContracts(cons, token);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (pickTokenRef.current === token) setLoadError(message);
      onNotify('error', `Không tìm được: ${message}`);
    } finally {
      setIsSearching(false);
    }
  };

  const clearSearch = () => {
    pickTokenRef.current++;
    setCustomerLoading(false);
    setFoundCustomer(null);
    setContracts([]);
    setCollaterals([]);
    setCards([]);
    setSelectedContract(null);
    setSearchCif('');
    setSearchName('');
    setSearchContract('');
    setLoadError(null);
    setSchedulesLoadError(null);
  };

  const reloadContractSchedules = useCallback(async (c: LoanContract) => {
    const token = ++contractTokenRef.current;
    setSelectedContract(c);
    setSchedules([]);
    setScheduleLoading(true);
    setScheduleError(null);
    try {
      const loaded = await fetchRepaymentSchedulesAPI(c.Id);
      if (token !== contractTokenRef.current) return;
      setSchedules(loaded);
      setAllSchedulesMap(prev => ({ ...prev, [c.Id]: loaded }));
    } catch (error) {
      if (token === contractTokenRef.current) setScheduleError(error instanceof Error ? error.message : String(error));
    } finally {
      if (token === contractTokenRef.current) setScheduleLoading(false);
    }
  }, []);

  const openContract = async (c: LoanContract) => {
    const loading = reloadContractSchedules(c);
    onContractOpened(c);
    await loading;
  };

  const selectContract = async (c: LoanContract) => {
    if (selectedContract?.Id === c.Id) {
      contractTokenRef.current++;
      setSelectedContract(null);
      setSchedules([]);
      onContractClosed();
      return;
    }
    await openContract(c);
  };

  return {
    searchCif, setSearchCif,
    searchName, setSearchName,
    searchContract, setSearchContract,
    isSearching,
    allCustomers,
    directory,
    foundCustomer, setFoundCustomer,
    creditContracts, setCreditContracts,
    contracts, setContracts,
    collaterals,
    cards,
    selectedContract, setSelectedContract,
    schedules, setSchedules,
    scheduleLoading, scheduleError,
    allSchedulesMap, setAllSchedulesMap,
    loadError, schedulesLoadError, customerLoading,
    loadAllSchedulesForContracts,
    pickCustomer,
    search,
    selectContract,
    openContract,
    reloadContractSchedules,
    cancelContractLoad,
    clearSearch,
  };
}
