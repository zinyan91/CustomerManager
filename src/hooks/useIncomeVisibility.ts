import { useEffect, useRef, useState } from 'react';
import { loadIncomeVisibility, saveIncomeVisibility } from '../lib/api/incomeVisibilityApi';
import { reportErrorMessage } from '../lib/reports/errorMessage';

export function useIncomeVisibility(userId: string) {
  const [hidden, setHidden] = useState<string[]>();
  const [visibilityError, setError] = useState('');
  const revision = useRef(0);
  useEffect(() => {
    let active = true;
    setHidden(undefined);
    setError('');
    void loadIncomeVisibility(userId).then(ids => {
      if (active) setHidden(ids);
    }).catch(cause => {
      if (active) setError(reportErrorMessage(cause));
    });
    return () => { active = false; };
  }, [userId]);

  function update(ids: string[]) {
    if (!userId || !hidden) return;
    const request = ++revision.current;
    setHidden(ids);
    setError('');
    void saveIncomeVisibility(userId, ids).catch(cause => {
      if (revision.current === request) setError(reportErrorMessage(cause));
    });
  }

  return { hidden: hidden ?? [], visibilityReady: !!hidden, visibilityError, update };
}
