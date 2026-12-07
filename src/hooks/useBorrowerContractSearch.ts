import { useCallback, useEffect, useRef, useState } from 'react';
import type { Customer } from '../types';
import { findBorrowerByContractNumber } from '../lib/api/borrowerContractSearch';

export function useBorrowerContractSearch(borrowers: readonly Customer[], onMatch: (id: number) => void) {
  const [number, setNumber] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const revision = useRef(0);
  const cancel = useCallback(() => { revision.current++; }, []);

  useEffect(() => {
    setSearching(false);
    setError(null);
    return cancel;
  }, [borrowers, cancel]);

  const reset = () => {
    cancel();
    setNumber('');
    setSearching(false);
    setError(null);
  };

  const search = async () => {
    if (!number.trim() || searching) return;
    const id = ++revision.current;
    const isCurrent = () => revision.current === id;
    setSearching(true);
    setError(null);
    try {
      const borrower = await findBorrowerByContractNumber(borrowers, number, isCurrent);
      if (!isCurrent()) return;
      if (borrower) {
        reset();
        onMatch(borrower.Id);
      } else {
        setError('Không tìm thấy khách hàng vay theo số HĐTD.');
      }
    } catch (err) {
      if (isCurrent()) setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (isCurrent()) setSearching(false);
    }
  };

  return { number, setNumber, searching, error, reset, search };
}
