import { drawPart, drawParty } from '../lib/disbursement/forms';
import { useEffect, useRef, useState } from 'react';
import { copyDraft, createDraft, patchDraft, type Draft, type Patch } from '../lib/disbursement/draft';
import { listDrafts, removeDraft, saveDraft } from '../lib/disbursement/store';

export const errorText = (e: unknown) =>
  e && typeof e === 'object' && 'message' in e ? String(e.message) : String(e);
export function useDisbursement(
  owner: string,
  home: boolean,
  navigate: (next: 'draw' | 'home') => boolean,
  dirty: (value: boolean) => void,
) {
  const [rows, setRows] = useState<Draft[]>([]);
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState(false);
  const [revision, refresh] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    if (!home) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    listDrafts(owner)
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch((e) => {
        if (!cancelled) setError(errorText(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [home, owner, revision]);
  function open(row: Draft, preview = false) {
    if (!navigate('draw')) return;
    setError('');
    setDraft({...row, payload:{...row.payload,part:drawPart(row.payload)}});
    setView(preview);
    dirty(!row.revision);
  }
  const patch: Patch = (p, extra) => {
    if (lock.current || view) return;
    setDraft((d) => d && { ...d, payload: patchDraft(d.payload, p, extra) });
    dirty(true);
  };
  async function persist(row: Draft, remove = false) {
    if (
      lock.current ||
      (remove &&
        !window.confirm('Xóa hồ sơ giải ngân của ' + (drawParty(row.payload).name || 'khách hàng mới') + '?'))
    )
      return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (remove) {
        await removeDraft(row);
        setRows((old) => old.filter((r) => r.id !== row.id));
      } else {
        const saved = await saveDraft(row);
        setDraft(saved);
        dirty(false);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    draft,
    rows,
    error,
    loading,
    busy,
    view,
    setView,
    patch,
    open,
    retry: () => refresh((n) => n + 1),
    start: (id: string) => {
      const row = createDraft([], false);
      row.payload.selected = [id];
      open(row);
    },
    copy: (row: Draft) => open(copyDraft(row)),
    remove: (row: Draft) => persist(row, true),
    save: () => draft && persist(draft),
  };
}
