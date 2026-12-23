import { useEffect, useMemo, useRef, useState } from 'react';
import { emptyCommon } from '../lib/dossier';
import { leaseStore, type Lease } from '../lib/leaseStore';
import { TEMPLATE_BY_ID } from '../components/documents/registry/templates';
import { errorText } from './useDisbursement';


export function useLease(owner: string, home: boolean, navigate: (screen: 'lease') => boolean,
  dirty: (value: boolean) => void) {
  const store = useMemo(() => leaseStore(owner), [owner]);
  const [rows, setRows] = useState<Lease[]>([]);
  const [draft, setDraft] = useState<Lease>();
  const [view, setView] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    if (!home) return;
    let cancelled = false;
    const refresh = () => setAttempt(n => n + 1);
    setLoading(true);
    setError('');
    store.list().then(data => {
      if (!cancelled) setRows(data);
    }).catch(e => {
      if (!cancelled) setError(errorText(e));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    window.addEventListener('focus', refresh);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', refresh);
    };
  }, [home, store, attempt]);
  function open(row: Lease, preview = false) {
    if (!navigate('lease')) return;
    setError('');
    setDraft(row);
    setView(preview);
    dirty(!row.saved);
  }
  async function persist(row: Lease, remove = false) {
    if (lock.current) return;
    if (remove && !window.confirm('Xóa ' + TEMPLATE_BY_ID[row.template].label + ' của ' +
        (row.common.partyA.name || 'khách hàng mới') + '?')) return;
    lock.current = true;
    setBusy(true);
    try {
      const saved = await store.write(row, remove);
      if (saved) { setDraft(saved); dirty(false); }
      else setRows(old => old.filter(r => r.id !== row.id));
      setError('');
    } catch (e) { setError(errorText(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  return {
    busy, loading, retry: () => setAttempt(n => n + 1),
    rows, draft, view, setView, error, open,
    start: (template: string) => open({id: crypto.randomUUID(), template, common: emptyCommon(),
      specific: structuredClone(TEMPLATE_BY_ID[template].specificDefaults), part: 0, saved: 0, revision: 0}),
    patch(change: {common?: Partial<Lease['common']>, specific?: Lease['specific'], part?: number}) {
      if (view || lock.current) return;
      setDraft(old => old && {...old, ...change,
        common: {...old.common, ...change.common}, specific: {...old.specific, ...change.specific}});
      dirty(true);
    },
    save: () => draft && persist(draft),
    remove: (row: Lease) => persist(row, true)
  };
}
