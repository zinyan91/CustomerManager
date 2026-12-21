import { useState } from 'react';
import type { ApprovalExtension, CreditContract } from '../types';
import { extendApprovalAPI } from '../lib/api';
import { extensionError } from '../lib/approvalExtension';

export function useApprovalExtension(contract: CreditContract, today: string, onExtended: (cc: CreditContract) => void) {
  const [initial, setInitial] = useState(contract.InitialApprovalEndDate ?? '');
  const [entry, setEntry] = useState<ApprovalExtension>({
    kind: 'existing', reviewedOn: today, until: contract.ContractEndDate ?? '', documentNo: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    if (saving) return;
    const draft = { ...entry, documentNo: entry.kind === 'existing' ? '' : entry.documentNo.trim() };
    const problem = extensionError({ ...contract, InitialApprovalEndDate: initial }, draft, today);
    if (problem) return setError(problem);
    setSaving(true);
    setError('');
    try {
      onExtended(await extendApprovalAPI(contract, initial, draft));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };
  return { entry, setEntry, initial, setInitial, saving, error, save };
}
