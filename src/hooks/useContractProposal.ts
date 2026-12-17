import { customersNamed } from '../lib/ai/creditBatch';
import { foldSearch } from '../lib/textFold';
import { useEffect, useState } from 'react';
import type { CreditContract, Customer } from '../types';
import { fetchMortgageContractsAPI } from '../lib/api/mortgageContractApi';
import { fetchCollateralsByCustomerAPI } from '../lib/api/collateralApi';
import { contractCandidates, contractReview, type LoanDocument } from '../lib/contractIntake';
import { fetchCustomersStrictAPI } from '../lib/api/customerApi';
import { fetchAllCreditContractsAPI } from '../lib/api/creditContractApi';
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
    setRecords(undefined);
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
  const [result, setResult] = useState<{ owner: Customer; source: typeof records; lines: string[]; error?: string }>();
  useEffect(() => {
    if (!selected || !records) return;
    let active = true;
    Promise.all([fetchMortgageContractsAPI(selected.Id), fetchCollateralsByCustomerAPI(selected.Id, true)])
      .then(([mortgages, assets]) => {
        if (!active) return;
        const check = contractReview(doc, selected.Id, records.contracts, mortgages, assets);
        const codes = check.selected.map(id => assets.find(a => a.Id === id)?.AssetCode ?? '#' + id);
        setResult({ owner: selected, source: records, lines: [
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
  const checked = result && result.owner === selected && result.source === records ? result : undefined;
  function review() {
    if (!selected || !checked || checked.error) return;
    setTransferError('');
    const borrowers = doc.borrowers.map(b => !b.cif && !b.nationalId && foldSearch(b.name) === foldSearch(selected.FullName)
      ? { ...b, cif: selected.CifKh } : b);
    openCrmContract({ customerId: selected.Id, document: { ...doc, borrowers } }, setTransferError);
  }
  return { customers, choose, needsCif, selected, review, error, transferError: checked?.error || transferError, lines: checked?.error ? undefined : checked?.lines };
}
