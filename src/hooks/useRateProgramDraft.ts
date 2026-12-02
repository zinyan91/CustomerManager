import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchRateProgramDataAPI, saveDraftAPI, verifyRateProgramAPI } from '../lib/api/rateProgramDraftApi';
import {
  diffRateProgram, draftErrors, previousVerifiedProgram,
  type DraftRow, type DraftSectionId, type RateProgramData,
} from '../lib/rateProgramDraft';
import type { RateProgram } from '../lib/rateQuote';

const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/** Sửa bản nháp một chương trình lãi suất, so với kỳ trước, lưu và xác nhận đã đối chiếu. */
export function useRateProgramDraft(draft: RateProgram | null, programs: readonly RateProgram[], reload: () => Promise<void> | void) {
  const previous = useMemo(() => (draft ? previousVerifiedProgram(programs, draft) : null), [draft, programs]);
  const [data, setData] = useState<RateProgramData | null>(null);
  const [before, setBefore] = useState<RateProgramData | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      const [own, prev] = await Promise.all([
        fetchRateProgramDataAPI(draft),
        previous ? fetchRateProgramDataAPI(previous) : Promise.resolve(null),
      ]);
      setData(own);
      setBefore(prev);
      setDirty(false);
    } catch (err) {
      setError(errorText(err, 'Không đọc được bản nháp.'));
    } finally {
      setBusy(false);
    }
  }, [draft, previous]);

  useEffect(() => { void load(); }, [load]);

  const setProgramField = useCallback((key: string, value: unknown) => {
    setData(d => (d ? { ...d, program: { ...d.program, [key]: value } } : d));
    setDirty(true);
  }, []);

  const setCell = useCallback((section: DraftSectionId, index: number, key: string, value: unknown) => {
    setData(d => {
      if (!d) return d;
      const rows = [...(d.sections[section] ?? [])];
      rows[index] = { ...rows[index], [key]: value };
      return { ...d, sections: { ...d.sections, [section]: rows } };
    });
    setDirty(true);
  }, []);

  const addRow = useCallback((section: DraftSectionId, after?: number) => {
    setData(d => {
      if (!d) return d;
      const rows: DraftRow[] = [...(d.sections[section] ?? [])];
      rows.splice(after === undefined ? rows.length : after + 1, 0, {});
      return { ...d, sections: { ...d.sections, [section]: rows } };
    });
    setDirty(true);
  }, []);

  const removeRow = useCallback((section: DraftSectionId, index: number) => {
    setData(d => {
      if (!d) return d;
      const rows = (d.sections[section] ?? []).filter((_, i) => i !== index);
      return { ...d, sections: { ...d.sections, [section]: rows } };
    });
    setDirty(true);
  }, []);

  const errors = useMemo(() => (draft && data ? draftErrors(draft.Kind, data) : []), [draft, data]);
  const changes = useMemo(() => (draft && data ? diffRateProgram(draft.Kind, before, data) : []), [draft, data, before]);

  const save = useCallback(async (): Promise<boolean> => {
    if (!draft || !data) return false;
    if (errors.length > 0) {
      setError(errors[0]);
      return false;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await saveDraftAPI(draft.Id, data, draft.Kind);
      await reload();
      setDirty(false);
      setMessage('Đã lưu bản nháp.');
      return true;
    } catch (err) {
      setError(errorText(err, 'Lưu thất bại.'));
      return false;
    } finally {
      setBusy(false);
    }
  }, [draft, data, errors, reload]);

  const verify = useCallback(async (): Promise<boolean> => {
    if (!draft) return false;
    if (dirty && !(await save())) return false;
    setBusy(true);
    setError('');
    try {
      await verifyRateProgramAPI(draft.Id);
      await reload();
      setMessage('Đã xác nhận đối chiếu. Chương trình dùng được để chào khách.');
      return true;
    } catch (err) {
      setError(errorText(err, 'Xác nhận thất bại.'));
      return false;
    } finally {
      setBusy(false);
    }
  }, [draft, dirty, save, reload]);

  return {
    data, previous, changes, errors, dirty, busy, error, message,
    setProgramField, setCell, addRow, removeRow, save, verify, reload: load,
  };
}
