import { useEffect, useState } from 'react';
import { createPayee, readPayees } from '../lib/disbursement/payees';
import { seller, type Data, type Patch } from '../lib/disbursement/draft';
import type { DisbursementPayee } from '../lib/disbursementDb';
import { errorText } from './useDisbursement';

export function useDrawPayees(data: Data, patch: Patch) {
  const [list, setList] = useState<DisbursementPayee[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let live = true;
    readPayees()
      .then((rows) => {
        if (live) setList(rows);
      })
      .catch((e) => {
        if (live) setError(errorText(e));
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, []);
  function select(id: string | null) {
    const p = list.find((x) => x.Id === id);
    const account = p?.BankAccounts?.[0];
    patch(
      seller(
        account && p
          ? {
              ...p,
              AccountNumber: account.accountNumber,
              BankName: account.bankName,
              BankBranch: account.bankBranch,
            }
          : p,
      ),
      { payeeId: p?.Id },
    );
  }
  async function save() {
    setBusy(true);
    setError('');
    try {
      const p = await createPayee(data.common);
      setList((old) => [p, ...old]);
      patch({}, { payeeId: p.Id });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return {
    list,
    busy,
    error,
    select,
    save,
    accounts: list.find((p) => p.Id === data.payeeId)?.BankAccounts ?? [],
  };
}
