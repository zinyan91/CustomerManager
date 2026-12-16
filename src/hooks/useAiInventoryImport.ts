import { useEffect, useMemo, useRef, useState } from 'react';
import type { StockInput } from '../lib/ai/inventoryWorkbook';
import { planStockImport } from '../lib/ai/inventoryBatch';
import { fetchAiInventoryCatalog } from '../lib/api/aiInventoryReadApi';
import { saveStockBatch } from '../lib/api/aiInventoryBatchApi';
import type { StockRow } from '../lib/ai/inventoryProposal';

type Preview = { rows: StockInput[]; catalog: StockRow[]; filename: string };

export function useAiInventoryImport(userId: string | null, allowed: boolean) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [group, setGroup] = useState('');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof saveStockBatch>> | null>(null);
  const revision = useRef(0);
  const busy = useRef(false);
  function reset() {
    revision.current++;
    setPreview(null);
    setGroup('');
    setResult(null);
  }
  useEffect(() => {
    reset();
    const invalidate = () => { revision.current++; };
    return invalidate;
  }, [userId, allowed]);

  async function prepare(files: readonly File[], required: boolean) {
    if (!allowed || !userId) throw new Error('Bạn không có quyền cập nhật kho.');
    if (busy.current) throw new Error('Đang lưu hàng tồn kho.');
    const current = ++revision.current;
    const { readStockWorkbook } = await import('../lib/ai/inventoryWorkbook');
    const rows: StockInput[] = [];
    const missing: string[] = [];
    for (const file of files) {
      const parsed = readStockWorkbook(await file.arrayBuffer(), file.name);
      if (!parsed.length) missing.push(file.name);
      for (const row of parsed) rows.push({ ...row, source: file.name + ' · ' + row.source });
    }
    if (!required && !rows.length) return false;
    if (missing.length || !rows.length) throw new Error('Không nhận diện được bảng tồn kho trong ' + missing.join(', '));
    const catalog = await fetchAiInventoryCatalog();
    if (revision.current !== current) return true;
    reset();
    setPreview({ rows, catalog, filename: files.map(f => f.name).join(', ') });
    return true;
  }

  const plan = useMemo(() => planStockImport(preview?.rows ?? [], preview?.catalog ?? [], group), [preview, group]);
  const groups = useMemo(() => [...new Set(preview?.catalog.map(row => row.CategoryName))], [preview]);
  async function confirm() {
    if (!allowed || !userId || busy.current || result || !plan.changes.length || plan.errors.length) return;
    const current = revision.current;
    busy.current = true;
    setSaving(true);
    try {
      const outcome = await saveStockBatch(plan.changes);
      if (revision.current !== current) return;
      setResult(outcome);
      const touched = new Set(plan.changes.filter(p => outcome.saved.has(p.id)).map(p => p.payload.CategoryName));
      for (const detail of touched) window.dispatchEvent(new CustomEvent('inventory-saved', { detail }));
    } catch (error) {
      if (revision.current === current) setResult({ saved: new Set(), errors: [error instanceof Error ? error.message : String(error)] });
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return { preview, group, groups, setGroup, prepare, plan, confirm, saving, reset, result };
}
