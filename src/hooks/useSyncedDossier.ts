import { vhttParty } from '../lib/vhttParty';
import { useEffect, useMemo, useRef, useState } from 'react';
import { emptyCommon } from '../lib/dossier';
import { cardParts, leaseParts, repairParts, dossierStore, type DossierKind, type SyncedDossier } from '../lib/dossierStore';
import { TEMPLATE_BY_ID } from '../components/documents/registry/templates';
import { errorText } from './useDisbursement';


export function useSyncedDossier(kind: DossierKind, owner: string, home: boolean, navigate: (screen: DossierKind) => boolean,
  dirty: (value: boolean) => void) {
  const parts = {vhtt: ['Thông tin biểu mẫu'], card: cardParts, repair: repairParts, lease: leaseParts}[kind];
  const party = (row: SyncedDossier) => kind === 'vhtt' ? vhttParty(row.specific) : row.common.partyA;
  const title = (row: SyncedDossier) => {
    if (kind === 'card') return 'Hồ sơ thẻ tín dụng';
    if (kind === 'repair') return 'Hồ sơ sửa chữa nhà';
    return TEMPLATE_BY_ID[row.template].label;
  };
  const store = useMemo(() => dossierStore(owner, kind), [owner, kind]);
  const [rows, setRows] = useState<SyncedDossier[]>([]);
  const [draft, setDraft] = useState<SyncedDossier>();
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
  function open(row: SyncedDossier, preview = false) {
    if (!navigate(kind)) return;
    setError('');
    setDraft(row);
    setView(preview);
    dirty(!row.saved);
  }
  async function persist(row: SyncedDossier, remove = false) {
    if (lock.current) return;
    if (remove && !window.confirm('Xóa ' + title(row) + ' của ' +
        (party(row).name || 'khách hàng mới') + '?')) return;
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
    kind, parts, title, party, busy, loading, retry: () => setAttempt(n => n + 1),
    rows, draft, view, setView, error, open,
    start: (template: string) => open({id: crypto.randomUUID(), template, common: emptyCommon(),
      specific: kind === 'card' ? {} : {
        ...structuredClone(TEMPLATE_BY_ID[template].specificDefaults),
        ...(template === 'bm02_to_trinh_giai_ngan' ? {sections: []} : {}),
      }, part: 0, saved: 0, revision: 0}),
    patch(change: {common?: Partial<SyncedDossier['common']>, specific?: SyncedDossier['specific'], part?: number}) {
      if (view || lock.current) return;
      setDraft(old => old && {...old, ...change,
        common: {...old.common, ...change.common}, specific: {...old.specific, ...change.specific}});
      dirty(true);
    },
    save: () => draft && persist(draft),
    remove: (row: SyncedDossier) => persist(row, true)
  };
}
