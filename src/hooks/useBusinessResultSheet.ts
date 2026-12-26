import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { can } from '../lib/permissions';
import type { DepositClassificationReport, KqkdRecord, KqkdSheet } from '../types/businessResult';
import type { AdminUser } from '../lib/userAdmin';
import {
  KqkdConflictError,
  addKqkdEditorAPI,
  fetchIsKqkdEditorAPI,
  fetchKqkdEditorIdsAPI,
  fetchKqkdSheetAPI,
  removeKqkdEditorAPI,
  saveKqkdSheetAPI,
} from '../lib/api/businessResultApi';
import { listAdminUsers } from '../lib/api/userAdminApi';
import { buildKqkdWorkbook } from '../lib/businessResult/exportXlsx';
import { downloadBytes } from '../lib/xlsExport';
import { MIME_XLSX } from '../lib/xlsxWriter';
import { todayIso } from '../lib/utils';
import { reportErrorMessage } from '../lib/reports/errorMessage';
import { notifyReportSaved, onReportSaved } from '../lib/reports/reportRefresh';

/** Trạng thái bảng KQKD: bản đã lưu, bản đang sửa, quyền sửa và danh sách người được sửa (admin). */
export function useBusinessResultSheet() {
  const { user, isAdmin, role } = useAuth();
  const userId = user?.id ?? null;

  const [saved, setSaved] = useState<KqkdRecord | null>(null);
  const [draft, setDraft] = useState<KqkdSheet | null>(null);
  const [depositReports, setDepositReports] = useState<DepositClassificationReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isEditor, setIsEditor] = useState(false);
  /** Ô "Hiện dòng đang ẩn": hiện cả dòng đánh dấu Ẩn trên bảng và bản xuất; chỉ đổi cách xem, không lưu. */
  const [showHidden, setShowHidden] = useState(false);
  const seq = useRef(0);
  const draftRef = useRef<KqkdSheet | null>(null);

  const reload = useCallback(async () => {
    const current = ++seq.current;
    setLoading(true);
    setError(null);
    setActionError(null);
    setConflict(false);
    try {
      const [record, editor] = await Promise.all([
        fetchKqkdSheetAPI(),
        userId ? fetchIsKqkdEditorAPI(userId) : Promise.resolve(false),
      ]);
      if (current !== seq.current) return;
      setSaved(record);
      draftRef.current = record.sheet;
      setDraft(record.sheet);
      setDepositReports([]);
      setIsEditor(editor);
    } catch (err) {
      if (current === seq.current) setError(reportErrorMessage(err));
    } finally {
      if (current === seq.current) setLoading(false);
    }
  }, [userId]);

  const invalidateRequests = useCallback(() => { seq.current++; }, []);

  useEffect(() => {
    void reload();
    return invalidateRequests;
  }, [reload, invalidateRequests]);

  const canEdit = isAdmin || can(role, 'report.editAll') || isEditor;
  const dirty = useMemo(
    () => Boolean(depositReports.length || (saved && draft && JSON.stringify(saved.sheet) !== JSON.stringify(draft))),
    [saved, draft, depositReports]
  );
  const dirtyRef = useRef(dirty);
  const savingRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => onReportSaved((change) => {
    if (change.kind === 'kqkd' && !dirtyRef.current && !savingRef.current) void reload();
  }), [reload]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !dirtyRef.current && !savingRef.current) {
        void reload();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  /** Áp một thao tác sửa; thao tác báo lỗi (ví dụ xóa cột đang được tính) thì giữ nguyên bảng và hiện lỗi. */
  const edit = useCallback((fn: (s: KqkdSheet) => KqkdSheet, deposits?: DepositClassificationReport) => {
    if (!canEdit || !draftRef.current) return;
    try {
      const next = fn(draftRef.current);
      draftRef.current = next;
      setDraft(next);
      if (deposits) {
        setDepositReports(previous => [...previous.filter(report => report.day !== deposits.day), deposits]);
      }
      setActionError(null);
    } catch (err) {
      setActionError(reportErrorMessage(err));
    }
  }, [canEdit]);

  const save = useCallback(async (): Promise<boolean> => {
    const currentDraft = draftRef.current;
    if (!canEdit || !currentDraft || !saved || savingRef.current) return false;
    const hasChanges = JSON.stringify(saved.sheet) !== JSON.stringify(currentDraft);
    if (!hasChanges && !depositReports.length && saved.version !== null) {
      setActionError(null);
      return true;
    }
    const current = ++seq.current;
    savingRef.current = true;
    setSaving(true);
    setActionError(null);
    const pendingDeposits = depositReports;
    try {
      const next = pendingDeposits.length
        ? await saveKqkdSheetAPI(currentDraft, saved.version, pendingDeposits)
        : await saveKqkdSheetAPI(currentDraft, saved.version);
      if (current !== seq.current) return false;
      setLoading(false);
      setSaved(next);
      draftRef.current = next.sheet;
      setDraft(next.sheet);
      setDepositReports([]);
      notifyReportSaved(pendingDeposits.length ? { kind: 'kqkd', deposits: true } : { kind: 'kqkd' });
      return true;
    } catch (err) {
      if (current === seq.current) {
        if (err instanceof KqkdConflictError) setConflict(true);
        setActionError(reportErrorMessage(err));
      }
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [canEdit, saved, depositReports]);

  const discard = useCallback(() => {
    if (saved) {
      draftRef.current = saved.sheet;
      setDraft(saved.sheet);
    }
    setActionError(null);
    setDepositReports([]);
  }, [saved]);

  const reportValidationError = useCallback((message: string) => {
    setActionError(message);
  }, []);

  const exportExcel = useCallback((source: KqkdSheet | null = draft, hiddenColumns?: ReadonlySet<string>, editing = false) => {
    if (!source) return;
    setActionError(null);
    try {
      downloadBytes(buildKqkdWorkbook(source, { includeHidden: showHidden, hiddenColumns, editing }), `Bao_Cao_Nhanh_KQKD_${todayIso()}.xlsx`, MIME_XLSX);
    } catch (err) {
      setActionError(reportErrorMessage(err));
    }
  }, [draft, showHidden]);

  // ---- Người được sửa (chỉ admin) ----
  const [editorIds, setEditorIds] = useState<string[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [editorsLoading, setEditorsLoading] = useState(false);
  const [editorsError, setEditorsError] = useState<string | null>(null);

  const loadEditors = useCallback(async () => {
    if (!isAdmin) return;
    setEditorsLoading(true);
    setEditorsError(null);
    try {
      const [ids, list] = await Promise.all([fetchKqkdEditorIdsAPI(), listAdminUsers()]);
      setEditorIds(ids);
      setUsers(list);
    } catch (err) {
      setEditorsError(reportErrorMessage(err));
    } finally {
      setEditorsLoading(false);
    }
  }, [isAdmin]);

  const addEditor = useCallback(async (id: string) => {
    if (!isAdmin || !userId) return;
    setEditorsError(null);
    try {
      await addKqkdEditorAPI(id, userId);
      setEditorIds(prev => (prev.includes(id) ? prev : [...prev, id]));
    } catch (err) {
      setEditorsError(reportErrorMessage(err));
    }
  }, [isAdmin, userId]);

  const removeEditor = useCallback(async (id: string) => {
    if (!isAdmin) return;
    setEditorsError(null);
    try {
      await removeKqkdEditorAPI(id);
      setEditorIds(prev => prev.filter(x => x !== id));
    } catch (err) {
      setEditorsError(reportErrorMessage(err));
    }
  }, [isAdmin]);

  return {
    sheet: draft,
    savedSheet: saved?.version != null ? saved.sheet : null,
    savedAt: saved?.updatedAt ?? null,
    neverSaved: saved?.version === null,
    loading, error, actionError, conflict, saving, dirty, canEdit, isAdmin, showHidden, setShowHidden,
    reload, edit, save, discard, exportExcel, reportValidationError,
    editors: { ids: editorIds, users, loading: editorsLoading, error: editorsError, load: loadEditors, add: addEditor, remove: removeEditor },
  };
}

export type BusinessResultController = ReturnType<typeof useBusinessResultSheet>;
