import { useCallback, useEffect, useState } from 'react';
import { activateAiKey, getAiActivationStatus } from '../lib/api/aiConfigApi';

export function useAiKeyConfig(enabled: boolean) {
  const [activated, setActivated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await getAiActivationStatus();
      setActivated(res.activated);
      setEditing(false);
    } catch (err) {
      setActivated(null);
      setLoadError(err instanceof Error ? err.message : 'Không kiểm tra được trạng thái Trợ lý AI.');
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const openChangeKey = useCallback(() => {
    setEditing(true);
    setKeyInput('');
    setSaveError(null);
    setSavedNotice(null);
  }, []);

  const cancelChangeKey = useCallback(() => {
    setEditing(false);
    setKeyInput('');
    setSaveError(null);
  }, []);

  const updateKeyInput = useCallback((value: string) => {
    setKeyInput(value);
    setSaveError(null);
  }, []);

  const submitKey = useCallback(async () => {
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setSaveError('Vui lòng nhập khóa Gemini.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    setSavedNotice(null);
    try {
      const res = await activateAiKey(trimmed);
      setActivated(res.activated);
      setKeyInput('');
      setEditing(false);
      setSavedNotice('Đã kích hoạt khóa Gemini.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Không kích hoạt được khóa Gemini.');
    } finally {
      setSaving(false);
    }
  }, [keyInput]);

  return {
    activated,
    loading,
    loadError,
    editing,
    keyInput,
    saving,
    saveError,
    savedNotice,
    reload,
    openChangeKey,
    cancelChangeKey,
    updateKeyInput,
    submitKey,
  };
}
