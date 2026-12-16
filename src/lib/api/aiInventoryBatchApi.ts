import type { AiWriteProposal } from '../../types/ai';
import { foldSearch } from '../textFold';
import { supabase } from '../supabase';
import { fetchAiInventoryCatalog } from './aiInventoryReadApi';
import { saveAiInventory } from './aiInventoryWriteApi';

export async function saveStockBatch(changes: AiWriteProposal[]) {
  const catalog = await fetchAiInventoryCatalog();
  const versions = new Map(catalog.map(row => [row.Id, row.UpdatedAt]));
  const key = (group: unknown, code: unknown) => JSON.stringify([group, foldSearch(String(code))]);
  const existing = new Set(catalog.map(row => key(row.CategoryName, row.Code)));
  for (const item of changes) {
    const conflict = item.mode === 'create'
      ? existing.has(key(item.payload.CategoryName, item.payload.Code))
      : versions.get(String(item.existingMeta?.Id)) !== item.existingMeta?.UpdatedAt;
    if (conflict) throw new Error(item.title + ' · Kho đã thay đổi. Hãy nạp lại tệp.');
  }

  const added = changes.filter(item => item.mode === 'create');
  const updates = changes.filter(item => item.mode === 'update');
  const saved = new Set<string>();
  const errors: string[] = [];
  if (added.length) {
    const { error } = await supabase.from('InventoryItems').insert(
      added.map(item => ({ ...item.payload, Id: item.id, UpdatedAt: new Date().toISOString() })));
    if (error) throw new Error(error.message);
    for (const item of added) saved.add(item.id);
  }
  let cursor = 0;
  async function worker() {
    while (cursor < updates.length) {
      const item = updates[cursor++];
      try {
        await saveAiInventory(item);
        saved.add(item.id);
      } catch (error) {
        errors.push(item.title + ' · ' + (error instanceof Error ? error.message : String(error)));
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(5, updates.length) }, worker));
  return { saved, errors };
}
