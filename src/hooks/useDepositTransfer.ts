import { useEffect, useRef, useState } from 'react';
import { fetchDepositRecipients, transferDepositCustomer, type DepositRecipient } from '../lib/api/depositManagementApi';
import { reportErrorMessage } from '../lib/reports/errorMessage';

export function useDepositTransfer(customerId: number, previous: string | null, onTransferred: (recipient: DepositRecipient) => void) {
  const [recipients, setRecipients] = useState<DepositRecipient[] | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    void fetchDepositRecipients().then(rows => {
      if (active) setRecipients(rows.filter(row => row.Code !== previous));
    }).catch(err => {
      if (active) setError(reportErrorMessage(err));
    });
    return () => { active = false; };
  }, [previous]);

  const recipient = recipients?.find(row => row.Code === code);
  const submit = async () => {
    if (!recipient || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await transferDepositCustomer(customerId, previous, recipient);
      onTransferred(recipient);
    } catch (err) {
      setError(reportErrorMessage(err));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return { recipients, code, setCode, error, saving, submit, canSubmit: !!recipient && !saving };
}
