import { useState, useEffect, useMemo, useCallback } from 'react';
import type {
  CardContract,
  Collateral,
  Customer,
  LoanContract,
  PledgeBundle,
  SavingsBook,
} from '../types';
import {
  fetchCustomersAPI,
  fetchCollateralsByCustomerAPI,
  fetchContractsByCustomerAPI,
  fetchSavingsBooksByCustomerAPI,
  fetchPledgeLoanBundleByCustomerAPI,
  fetchCardContractsByCustomerAPI,
  fetchCardSupplementaryHoldersAPI,
  saveCardContractAPI,
  replaceCardSupplementaryHoldersAPI,
  deleteCardContractAPI,
} from '../lib/api';
import { creditCustomerOptions } from '../lib/api/creditCustomers';
import {
  CARD_TENOR_MONTHS, SUPPLEMENTARY_RELATIONS,
  cardPoliciesForCollateralKind, cardPolicyOf,
  checkCardContract, isDebitCard,
  totalCardGrantedLimit,
  type CardCollateralKind, type CardHolderSide,
} from '../lib/cardContract';
import { checkCardCollateralLimit } from '../lib/cardCollateralLimit';
import { cardPolicyRuleOf, checkCardLimitAgainstPolicy } from '../lib/cardPolicyRules';
import { parseMoneyInput, formatMoneyInput, todayIso } from '../lib/utils';
import { addMonthsToDate } from '../lib/loanMath';
import { useSelectedCustomerId, useCustomerNavigate } from './useSelectedCustomerId';

type CustomerPledgeBundle = Pick<PledgeBundle, 'loans' | 'links' | 'repayments'>;
const EMPTY_PLEDGE_BUNDLE: CustomerPledgeBundle = { loans: [], links: [], repayments: [] };

export interface SupRow {
  FullName: string;
  Relation: string;
  RelationNote: string;
}

export const blankSup = (): SupRow => ({ FullName: '', Relation: SUPPLEMENTARY_RELATIONS[0], RelationNote: '' });

export function useCardContractController() {
  const selectedCustomerId = useSelectedCustomerId();
  const setSelectedCustomerId = useCustomerNavigate();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [contracts, setContracts] = useState<CardContract[]>([]);
  const [collaterals, setCollaterals] = useState<Collateral[]>([]);
  const [loanContracts, setLoanContracts] = useState<LoanContract[]>([]);
  const [savingsBooks, setSavingsBooks] = useState<SavingsBook[]>([]);
  const [pledgeBundle, setPledgeBundle] = useState<CustomerPledgeBundle>(EMPTY_PLEDGE_BUNDLE);
  const [limitDataLoaded, setLimitDataLoaded] = useState(false);
  const [limitDataError, setLimitDataError] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [fNumber, setFNumber] = useState('');
  const [fHolderSide, setFHolderSide] = useState<CardHolderSide>('KH');
  const [fHolderName, setFHolderName] = useState('');
  const [fProducts, setFProducts] = useState<string[]>([]);
  const [fLimit, setFLimit] = useState('');
  const [fCollateralKind, setFCollateralKindState] = useState<CardCollateralKind>('KHONG_TSBD');
  const [fPolicyKey, setFPolicyKey] = useState('');
  const [fCollateralId, setFCollateralId] = useState<number | ''>('');
  const [fSavingsBookId, setFSavingsBookId] = useState<number | ''>('');
  const [fIssueDate, setFIssueDate] = useState('');
  const [fNote, setFNote] = useState('');
  const [fClosed, setFClosed] = useState(false);
  const [sups, setSups] = useState<SupRow[]>([]);

  const setFCollateralKind = useCallback((next: CardCollateralKind) => {
    setFCollateralKindState(next);
    if (next === 'KHONG_TSBD' || next !== fCollateralKind) {
      setFCollateralId('');
      setFSavingsBookId('');
    }
  }, [fCollateralKind]);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 6000);
  }, []);

  const reloadCustomers = useCallback(async () => {
    const active = await creditCustomerOptions(await fetchCustomersAPI());
    active.sort((a, b) => (a.FullName || '').localeCompare(b.FullName || '', 'vi'));
    setCustomers(active);
  }, []);

  useEffect(() => {
    void reloadCustomers().catch(error => notify('error', String(error)));
  }, [reloadCustomers, notify]);

  useEffect(() => {
    setContracts([]);
    setCollaterals([]);
    setLoanContracts([]);
    setSavingsBooks([]);
    setPledgeBundle(EMPTY_PLEDGE_BUNDLE);
    setLimitDataLoaded(false);
    setLimitDataError(null);
    setShowForm(false);
    if (!selectedCustomerId) return;
    let huy = false;
    Promise.all([
      fetchCardContractsByCustomerAPI(selectedCustomerId),
      fetchCollateralsByCustomerAPI(selectedCustomerId, true),
      fetchContractsByCustomerAPI(selectedCustomerId),
      fetchSavingsBooksByCustomerAPI(selectedCustomerId),
      fetchPledgeLoanBundleByCustomerAPI(selectedCustomerId),
    ]).then(([cs, cols, loans, books, pledge]) => {
      if (huy) return;
      setContracts(cs);
      setCollaterals(cols);
      setLoanContracts(loans);
      setSavingsBooks(books);
      setPledgeBundle(pledge);
      setLimitDataLoaded(true);
    }).catch(error => {
      if (huy) return;
      const msg = error instanceof Error ? error.message : String(error);
      setLimitDataError(msg);
      notify('error', msg);
    });
    return () => { huy = true; };
  }, [selectedCustomerId, notify]);

  const customer = useMemo(
    () => customers.find(c => c.Id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const limitNum = parseMoneyInput(fLimit);
  const laGhiNo = isDebitCard({ CardProducts: fProducts.join(';') } as CardContract);
  const policy = cardPolicyOf(fPolicyKey);
  const rule = cardPolicyRuleOf(fPolicyKey);

  const policiesForKind = useMemo(
    () => cardPoliciesForCollateralKind(fCollateralKind),
    [fCollateralKind]
  );

  const totalGranted = useMemo(() => totalCardGrantedLimit(contracts), [contracts]);

  const resetForm = useCallback((openFor?: CardContract) => {
    if (openFor) {
      const kind = (openFor.CollateralKind as CardCollateralKind) || 'KHONG_TSBD';
      setEditingId(openFor.Id);
      setFNumber(openFor.CardContractNumber || '');
      setFHolderSide((openFor.CardHolderSide as CardHolderSide) || 'KH');
      setFHolderName(openFor.CardHolderName || '');
      setFProducts((openFor.CardProducts || '').split(';').map(s => s.trim()).filter(Boolean));
      setFLimit(openFor.GrantedLimit ? formatMoneyInput(String(openFor.GrantedLimit)) : '');
      setFCollateralKindState(kind);
      setFPolicyKey(openFor.PolicyCode || '');
      if (kind === 'KHONG_TSBD') {
        setFCollateralId('');
        setFSavingsBookId('');
      } else if (kind === 'TIEN_GUI' && openFor.CollateralId) {
        const hasCol = collaterals.some(c => c.Id === openFor.CollateralId);
        const migratedBook = !hasCol
          ? savingsBooks.find(b => b.MovedFromCollateralId === openFor.CollateralId)
          : undefined;
        if (migratedBook) {
          setFSavingsBookId(migratedBook.Id);
          setFCollateralId('');
        } else {
          setFCollateralId(openFor.CollateralId);
          setFSavingsBookId('');
        }
      } else {
        setFCollateralId(openFor.CollateralId ?? '');
        setFSavingsBookId('');
      }
      setFIssueDate(openFor.IssueDate || '');
      setFNote(openFor.Note || '');
      setFClosed(!!openFor.IsClosed);
      fetchCardSupplementaryHoldersAPI(openFor.Id)
        .then(rows => setSups(rows.map(r => ({
          FullName: r.FullName, Relation: r.Relation, RelationNote: r.RelationNote || '',
        }))))
        .catch(() => setSups([]));
    } else {
      setEditingId(null);
      setFNumber('');
      setFHolderSide('KH');
      setFHolderName(customer?.FullName || '');
      setFProducts([]);
      setFLimit('');
      setFCollateralKindState('KHONG_TSBD');
      setFPolicyKey('');
      setFCollateralId('');
      setFSavingsBookId('');
      setFIssueDate(todayIso());
      setFNote('');
      setFClosed(false);
      setSups([]);
    }
    setShowForm(true);
  }, [customer, collaterals, savingsBooks]);

  const toggleProduct = useCallback((name: string) => {
    setFProducts(prev => prev.includes(name) ? prev.filter(p => p !== name) : [...prev, name]);
  }, []);

  const save = useCallback(async () => {
    if (!selectedCustomerId) {
      notify('error', 'Chọn khách hàng trước.');
      return;
    }

    const selectedCollateralId = fCollateralKind === 'KHONG_TSBD' || fCollateralId === ''
      ? null
      : Number(fCollateralId);
    const selectedSavingsBookId = fCollateralKind === 'TIEN_GUI' && fSavingsBookId !== ''
      ? Number(fSavingsBookId)
      : null;

    const draft = {
      CardContractNumber: fNumber,
      CustomerId: selectedCustomerId,
      CardProducts: fProducts.join(';'),
      GrantedLimit: laGhiNo ? 0 : limitNum,
      PolicyCode: fPolicyKey,
      CollateralKind: fCollateralKind,
      CollateralId: selectedCollateralId,
    };

    const issues = checkCardContract({
      contract: draft,
      supplementaries: sups,
      existing: contracts,
      excludeId: editingId,
    });
    if (issues.length > 0) {
      notify('error', issues.map(i => i.message).join(' · '));
      return;
    }

    const bound = checkCardLimitAgainstPolicy(fPolicyKey, laGhiNo ? 0 : limitNum);
    if (!bound.ok) {
      notify('error', bound.message || 'Hạn mức vượt quy định của mã chính sách.');
      return;
    }

    if (fCollateralKind !== 'KHONG_TSBD' && !laGhiNo && !fClosed && (limitDataError || !limitDataLoaded)) {
      notify('error', limitDataError || 'Chưa nạp xong dữ liệu khoản vay và tiền gửi để kiểm tra hạn mức TSBĐ.');
      return;
    }

    const limitResult = checkCardCollateralLimit({
      collateralKind: fCollateralKind,
      requestedLimit: laGhiNo ? 0 : limitNum,
      isDebit: laGhiNo,
      isClosed: fClosed,
      collateralId: selectedCollateralId,
      savingsBookId: selectedSavingsBookId,
      collaterals,
      savingsBooks,
      loanContracts,
      otherCards: contracts.filter(c => c.Id !== editingId),
      pledgeLoans: pledgeBundle.loans,
      pledgeLinks: pledgeBundle.links,
      pledgeRepayments: pledgeBundle.repayments,
      today: todayIso(),
    });
    if (!limitResult.ok) {
      notify('error', limitResult.message || 'Hạn mức thẻ vượt khả năng bảo đảm.');
      return;
    }

    try {
      setLoading(true);
      const saved = await saveCardContractAPI({
        Id: editingId ?? undefined,
        CustomerId: selectedCustomerId,
        CardContractNumber: fNumber.trim(),
        CardHolderSide: fHolderSide,
        CardHolderName: fHolderName.trim() || null,
        CardProducts: fProducts.join(';') || null,
        GrantedLimit: laGhiNo ? null : limitNum,
        PolicyCode: fPolicyKey || null,
        CollateralKind: fCollateralKind,
        CollateralId: limitResult.resolvedCollateralId,
        TenorMonths: CARD_TENOR_MONTHS,
        IssueDate: fIssueDate || null,
        ExpiryDate: fIssueDate ? addMonthsToDate(fIssueDate, CARD_TENOR_MONTHS) : null,
        IsClosed: fClosed,
        Note: fNote.trim() || null,
      });

      await replaceCardSupplementaryHoldersAPI(
        saved.Id,
        sups.filter(s => s.FullName.trim()).map(s => ({
          FullName: s.FullName,
          Relation: s.Relation,
          RelationNote: s.RelationNote || null,
          NationalId: null,
        }))
      );

      const fresh = await fetchCardContractsByCustomerAPI(selectedCustomerId);
      setContracts(fresh);
      setShowForm(false);
      notify('success', editingId ? 'Đã cập nhật hợp đồng thẻ.' : 'Đã tạo hợp đồng thẻ.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [
    selectedCustomerId, fNumber, fProducts, laGhiNo, limitNum, fPolicyKey,
    fCollateralKind, fCollateralId, fSavingsBookId, sups, contracts, editingId,
    limitDataError, limitDataLoaded, collaterals, savingsBooks, loanContracts,
    pledgeBundle, notify, fHolderSide, fHolderName, fIssueDate, fClosed, fNote,
  ]);

  const remove = useCallback(async (c: CardContract) => {
    try {
      setLoading(true);
      await deleteCardContractAPI(c.Id);
      setContracts(prev => prev.filter(x => x.Id !== c.Id));
      if (editingId === c.Id) setShowForm(false);
      notify('success', `Đã xoá hợp đồng thẻ ${c.CardContractNumber}.`);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [editingId, notify]);

  return {
    selectedCustomerId,
    setSelectedCustomerId,
    customers,
    reloadCustomers,
    contracts,
    collaterals,
    savingsBooks,
    notification,
    setNotification,
    loading,
    showForm,
    setShowForm,
    editingId,
    fNumber,
    setFNumber,
    fHolderSide,
    setFHolderSide,
    fHolderName,
    setFHolderName,
    fProducts,
    setFProducts,
    fLimit,
    setFLimit,
    fCollateralKind,
    setFCollateralKind,
    fPolicyKey,
    setFPolicyKey,
    fCollateralId,
    setFCollateralId,
    fSavingsBookId,
    setFSavingsBookId,
    fIssueDate,
    setFIssueDate,
    fNote,
    setFNote,
    fClosed,
    setFClosed,
    sups,
    setSups,
    customer,
    limitNum,
    laGhiNo,
    policy,
    rule,
    policiesForKind,
    totalGranted,
    resetForm,
    toggleProduct,
    save,
    remove,
  };
}
