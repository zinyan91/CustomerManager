import { useCallback, useEffect, useState } from 'react';
import type { CardContract } from '../types';
import { fetchCardContractsStrictAPI } from '../lib/api';
import { fetchCardDirectoryAPI, importCardDirectoryAPI, saveImportedCardNumberAPI, type ImportedCard } from '../lib/api/cardDirectoryApi';
import { parseCardContractNumber } from '../lib/cardContract';
import { reportErrorMessage } from '../lib/reports/errorMessage';

export function useCardDirectory(customerId: number | null, reloadCustomers: () => Promise<void>) {
  const [imported, setImported] = useState<ImportedCard[]>([]);
  const [globalContracts, setGlobalContracts] = useState<CardContract[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [contractsError, setContractsError] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setListError('');
    try {
      setImported(await fetchCardDirectoryAPI());
    } catch (error) {
      setListError(reportErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    if (customerId !== null) return;
    let canceled = false;
    setContractsError('');
    void fetchCardContractsStrictAPI().then(rows => {
      if (!canceled) setGlobalContracts(rows);
    }).catch(error => {
      if (!canceled) setContractsError(reportErrorMessage(error));
    });
    return () => { canceled = true; };
  }, [customerId]);

  async function upload(file: File) {
    if (saving) return;
    setSaving(true);
    setMessage('');
    setActionError('');
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('File vượt 10 MB.');
      const { parseKqkdImport } = await import('../lib/businessResult/importFiles');
      const report = parseKqkdImport(new Uint8Array(await file.arrayBuffer()), file.name);
      if (report.kind !== 'cards') throw new Error('File phải có cột PRODUC PLAN và APPROVED DATE.');
      const summary = await importCardDirectoryAPI(report.rows, report.closedCardIds);
      await Promise.all([reload(), reloadCustomers()]);
      setMessage(`Đã lưu ${summary.saved} thẻ, bổ sung ${summary.newCustomers} khách hàng, bỏ qua ${report.closedCount} dòng thẻ đóng.`);
    } catch (error) {
      setActionError(reportErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function saveNumber(cardId: string, value: string) {
    const number = value.trim().toUpperCase();
    setActionError('');
    try {
      if (number && !parseCardContractNumber(number)) throw new Error('Nhập số hợp đồng theo dạng NAT/năm/số thứ tự.');
      await saveImportedCardNumberAPI(cardId, number || null);
      setImported(current => current.map(c => c.CardId === cardId ? { ...c, ContractNumber: number || null } : c));
      return true;
    } catch (error) {
      setActionError(reportErrorMessage(error));
      return false;
    }
  }

  return { imported, globalContracts, loading, error: actionError || listError || contractsError, saving, message, upload, saveNumber, reload };
}
