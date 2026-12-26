import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReceivableItem } from '../lib/debt';
import {
  deleteInventoryDebtDb, fetchInventoryDebtsDb, saveInventoryDebtDb, type InventoryDebtKind,
} from '../lib/inventoryDebtDb';

type Notify = (type: 'success' | 'error', message: string) => void;

export function useInventoryDebts(categoryName: string, showNotify: Notify) {
  const [lists, setLists] = useState<Record<InventoryDebtKind, ReceivableItem[]>>({ receivable: [], payable: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const categoryRef = useRef(categoryName);
  categoryRef.current = categoryName;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchInventoryDebtsDb(categoryName)
      .then(next => { if (active) setLists(next); })
      .catch((err: Error) => {
        if (!active) return;
        setLists({ receivable: [], payable: [] });
        setError(err.message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [categoryName, revision]);

  const reload = useCallback(() => setRevision(r => r + 1), []);

  const addDebt = useCallback((kind: InventoryDebtKind, item: ReceivableItem) => {
    const targetCategory = categoryName;
    setLists(prev => ({ ...prev, [kind]: [item, ...prev[kind]] }));
    saveInventoryDebtDb(item, kind, targetCategory).catch((err: Error) => {
      if (categoryRef.current === targetCategory) {
        setLists(prev => ({ ...prev, [kind]: prev[kind].filter(it => it.id !== item.id) }));
      }
      showNotify('error', `Chưa lưu được "${item.name}": ${err.message}`);
    });
  }, [categoryName, showNotify]);

  const updateDebt = useCallback((kind: InventoryDebtKind, id: string, patch: Partial<ReceivableItem>) => {
    const current = lists[kind].find(it => it.id === id);
    if (!current) return;
    const targetCategory = categoryName;
    const updated = { ...current, ...patch };
    setLists(prev => ({ ...prev, [kind]: prev[kind].map(it => (it.id === id ? updated : it)) }));
    saveInventoryDebtDb(updated, kind, targetCategory).catch((err: Error) => {
      if (categoryRef.current === targetCategory) {
        setLists(prev => ({ ...prev, [kind]: prev[kind].map(it => (it.id === id ? current : it)) }));
      }
      showNotify('error', `Chưa lưu được "${updated.name}": ${err.message}`);
    });
  }, [categoryName, lists, showNotify]);

  const removeDebt = useCallback((kind: InventoryDebtKind, id: string) => {
    const index = lists[kind].findIndex(it => it.id === id);
    if (index === -1) return;
    const removed = lists[kind][index];
    const targetCategory = categoryName;
    setLists(prev => ({ ...prev, [kind]: prev[kind].filter(it => it.id !== id) }));
    deleteInventoryDebtDb(id).catch((err: Error) => {
      if (categoryRef.current === targetCategory) {
        setLists(prev => {
          if (prev[kind].some(it => it.id === id)) return prev;
          const next = [...prev[kind]];
          next.splice(Math.min(index, next.length), 0, removed);
          return { ...prev, [kind]: next };
        });
      }
      showNotify('error', `Chưa xóa được trên CSDL: ${err.message}`);
    });
  }, [categoryName, lists, showNotify]);

  return {
    receivables: lists.receivable,
    payables: lists.payable,
    loading,
    error,
    reload,
    addDebt,
    updateDebt,
    removeDebt,
  };
}
