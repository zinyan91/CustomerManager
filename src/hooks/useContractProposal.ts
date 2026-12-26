import { customersNamed } from '../lib/ai/creditBatch';
import { foldSearch } from '../lib/textFold';
import { useEffect, useRef, useState } from 'react';
import type { CreditContract, Customer } from '../types';
import { fetchMortgageContractsAPI } from '../lib/api/mortgageContractApi';
import { fetchCollateralsByCustomerAPI } from '../lib/api/collateralApi';
import { contractCandidates, contractReview, reviewedContract, type ContractCheck, type LoanDocument } from '../lib/contractIntake';
import { fetchCustomersStrictAPI } from '../lib/api/customerApi';
import { saveCreditContractAPI, fetchAllCreditContractsAPI } from '../lib/api/creditContractApi';
import { openCrmContract } from '../lib/archiveAppraisalTransfer';

export function useContractDirectory(enabled: boolean, revision: number) {
  const [records, setRecords] = useState<{ customers: Customer[]; contracts: CreditContract[] }>();
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const refresh = () => setVersion(v => v + 1);
    window.addEventListener('focus', refresh);
    setError('');
    Promise.all([fetchCustomersStrictAPI(), fetchAllCreditContractsAPI()])
      .then(([customers, contracts]) => { if (active) setRecords({ customers, contracts }); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : String(err)); });
    return () => { active = false; window.removeEventListener('focus', refresh); };
  }, [enabled, revision, version]);
  return { records, error, reload: () => setVersion(v => v + 1) };
}

export function useContractProposal(doc: LoanDocument, directory: ReturnType<typeof useContractDirectory>) {
  const [choice, choose] = useState<number>();
  const [transferError, setTransferError] = useState('');
  const { records } = directory;
  let customers: Customer[] = [];
  let error = directory.error;
  let needsCif = false;
  if (records) {
    try {
      const names = doc.borrowers.filter(b => !b.cif && !b.nationalId);
      const choices = names.flatMap(b => customersNamed(records.customers, b.name));
      customers = contractCandidates(doc, records.customers, choices.length ? [] : records.contracts);
      if (choices.length) {
        needsCif = true;
        customers = [...new Set([...customers, ...choices])];
      }
      if (!customers.length) error = 'Chưa khớp CIF hoặc CCCD của bên vay với danh sách khách hàng.';
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
  }
  const selected = !needsCif && customers.length === 1 ? customers[0] : customers.find(c => c.Id === choice);
  const [result, setResult] = useState<{ owner: Customer; source: typeof records; check?: ContractCheck; lines: string[]; error?: string }>();
  useEffect(() => {
    if (!selected || !records) return;
    let active = true;
    Promise.all([fetchMortgageContractsAPI(selected.Id), fetchCollateralsByCustomerAPI(selected.Id, true)])
      .then(([mortgages, assets]) => {
        if (!active) return;
        const check = contractReview(doc, selected.Id, records.contracts, mortgages, assets);
        const codes = check.selected.map(id => assets.find(a => a.Id === id)?.AssetCode ?? '#' + id);
        setResult({ owner: selected, source: records, check, lines: [
          check.existing ? 'HĐTD đã có' : 'HĐTD mới',
          ...doc.mortgages.map(m => 'HĐTC ' + m.number),
          ...(codes.length ? ['TSBĐ ' + codes.join(', ')] : []),
          ...check.warnings,
        ] });
      })
      .catch(err => {
        if (active) setResult({ owner: selected, source: records, lines: [], error: err instanceof Error ? err.message : String(err) });
      });
    return () => { active = false; };
  }, [doc, selected, records]);
  // Giữ form ổn định cho cùng khách hàng khi danh mục tải lại nền, tránh mất dữ liệu đang nhập.
  const checked = result && result.owner.Id === selected?.Id && (!result.error || result.source === records) ? result : undefined;
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const pending = useRef(false);
  function confirmedDocument(customer: Customer) {
    const borrowers = doc.borrowers.map(b => !b.cif && !b.nationalId && foldSearch(b.name) === foldSearch(customer.FullName)
      ? { ...b, cif: customer.CifKh } : b);
    return { ...doc, borrowers };
  }
  async function save(amount: number, months: number) {
    if (!checked?.check || !selected || pending.current || saved) return;
    pending.current = true;
    setSaving(true);
    setTransferError('');
    try {
      const [people, contracts, mortgages, assets] = await Promise.all([
        fetchCustomersStrictAPI(), fetchAllCreditContractsAPI(), fetchMortgageContractsAPI(selected.Id),
        fetchCollateralsByCustomerAPI(selected.Id, true),
      ]);
      const owner = contractCandidates(confirmedDocument(selected), people, contracts).find(c => c.Id === selected.Id);
      if (!owner || owner.CifKh !== selected.CifKh || owner.FullName !== selected.FullName || owner.NationalId !== selected.NationalId) {
        throw new Error('Thông tin bên vay đã thay đổi. Tra lại trước khi lưu.');
      }
      const current = contractReview(doc, owner.Id, contracts, mortgages, assets);
      const payload = reviewedContract(checked.check, current, owner.Id, contracts, amount, months);
      await saveCreditContractAPI(payload);
      setSaved((current.existing ? 'Đã cập nhật HĐTD ' : 'Đã lưu HĐTD ') + doc.number);
      directory.reload();
    } catch (err) {
      setTransferError(err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  function review() {
    if (!selected || !checked || checked.error) return;
    setTransferError('');
    openCrmContract({ customerId: selected.Id, document: confirmedDocument(selected) }, setTransferError);
  }
  useEffect(() => { setTransferError(''); }, [records, selected]);
  return { save, saved, saving, check: checked?.check, customers, choose, needsCif, selected, review, error, transferError: checked?.error || transferError, lines: checked?.error ? undefined : checked?.lines };
}
