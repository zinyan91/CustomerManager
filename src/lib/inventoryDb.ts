import { allPages } from './api/paging';
import { safeLocalStorage, scopedCacheKey } from './localCacheScope';
import { supabase } from './supabase';
import type { InventoryItem } from './inventory';

const INVENTORY_STORAGE_KEY = 'customer_manager_inventory_db';
const DELETE_CHUNK_SIZE = 200;

export interface InventorySyncResult {
  syncedToServer: boolean;
  error?: string;
}

function getLocalInventory(): InventoryItem[] {
  const storage = safeLocalStorage();
  if (!storage) return [];
  try {
    const cached = storage.getItem(scopedCacheKey(INVENTORY_STORAGE_KEY));
    if (!cached) return [];
    const parsed = JSON.parse(cached);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalInventory(items: InventoryItem[]): void {
  const storage = safeLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(scopedCacheKey(INVENTORY_STORAGE_KEY), JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchInventoryItemsDb(categoryName?: string): Promise<InventoryItem[]> {
  try {
    const data = await allPages<Record<string, any>>((from, to) => {
      const query = supabase.from('InventoryItems').select('*');
      if (categoryName !== undefined) query.eq('CategoryName', categoryName);
      return query.order('Id').range(from, to);
    });
    const items: InventoryItem[] = data.map((d) => ({
      id: d.Id,
      code: d.Code || `SP${d.Id}`,
      name: d.Name || d.ItemName || '',
      unit: d.Unit || 'Kg',
      unitPrice: Number(d.UnitPrice || 0),
      beginningQty: Number(d.BeginningQty || 0),
      importQty: Number(d.ImportQty || 0),
      exportQty: Number(d.ExportQty || 0),
    }));

    if (categoryName === undefined) {
      saveLocalInventory(items);
    }
    return items;
  } catch (err) {
    if (categoryName !== undefined) throw err;
    console.error('fetchInventoryItemsDb error (using local fallback):', err);
    return getLocalInventory();
  }
}

export async function saveInventoryItemDb(item: InventoryItem, categoryName = 'HTK Lúa Gạo'): Promise<InventorySyncResult> {
  const current = getLocalInventory();
  const idx = current.findIndex(i => i.id === item.id);
  const nextLocal = idx >= 0
    ? current.map((i, k) => (k === idx ? item : i))
    : [...current, item];
  saveLocalInventory(nextLocal);

  try {
    const payload = {
      Id: item.id,
      CategoryName: categoryName,
      Code: item.code,
      Name: item.name,
      Unit: item.unit,
      UnitPrice: item.unitPrice,
      BeginningQty: item.beginningQty,
      ImportQty: item.importQty,
      ExportQty: item.exportQty,
      UpdatedAt: new Date().toISOString(),
    };

    const { error } = await supabase.from('InventoryItems').upsert(payload);
    if (error) {
      console.error('saveInventoryItemDb error:', error);
      return { syncedToServer: false, error: error.message };
    }
    return { syncedToServer: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error('saveInventoryItemDb error:', err);
    return { syncedToServer: false, error };
  }
}

export async function saveAllInventoryItemsDb(items: InventoryItem[], categoryName = 'HTK Lúa Gạo'): Promise<void> {
  const payload = items.map(item => ({
    Id: item.id,
    CategoryName: categoryName,
    Code: item.code,
    Name: item.name,
    Unit: item.unit,
    UnitPrice: item.unitPrice,
    BeginningQty: item.beginningQty,
    ImportQty: item.importQty,
    ExportQty: item.exportQty,
    UpdatedAt: new Date().toISOString(),
  }));

  const { error } = await supabase.from('InventoryItems').upsert(payload);
  if (error) throw new Error(error.message);
}

export async function deleteInventoryItemDb(itemId: string): Promise<InventorySyncResult> {
  let syncedToServer = true;
  let errorMessage: string | undefined;
  let removeLocal = true;

  try {
    const { data, error } = await supabase
      .from('InventoryItems')
      .delete()
      .eq('Id', itemId)
      .select('Id');

    if (error) {
      syncedToServer = false;
      errorMessage = error.message;
      console.error('deleteInventoryItemDb error:', error);
    } else if (!data || data.length === 0) {
      syncedToServer = false;
      removeLocal = false;
      errorMessage = 'Không xóa được mặt hàng trên máy chủ (không có quyền hoặc bản ghi không tồn tại).';
      console.error('deleteInventoryItemDb:', errorMessage);
    }
  } catch (err) {
    syncedToServer = false;
    errorMessage = err instanceof Error ? err.message : String(err);
    console.error('deleteInventoryItemDb error:', err);
  }

  if (removeLocal) {
    const current = getLocalInventory();
    saveLocalInventory(current.filter(i => i.id !== itemId));
  }

  return errorMessage ? { syncedToServer, error: errorMessage } : { syncedToServer };
}

export async function deleteInventoryItemsDb(itemIds: string[]): Promise<InventorySyncResult & { deletedCount: number }> {
  if (itemIds.length === 0) return { syncedToServer: true, deletedCount: 0 };

  const deletedIds = new Set<string>();
  let syncedToServer = true;
  let errorMessage: string | undefined;

  try {
    for (let i = 0; i < itemIds.length; i += DELETE_CHUNK_SIZE) {
      const chunk = itemIds.slice(i, i + DELETE_CHUNK_SIZE);
      const { data, error } = await supabase
        .from('InventoryItems')
        .delete()
        .in('Id', chunk)
        .select('Id');

      if (error) {
        syncedToServer = false;
        errorMessage = error.message;
        console.error('deleteInventoryItemsDb error:', error);
        break;
      }
      for (const row of data ?? []) {
        if (row && typeof row.Id === 'string') deletedIds.add(row.Id);
      }
    }

    if (syncedToServer && deletedIds.size < itemIds.length) {
      syncedToServer = false;
      errorMessage = `Chỉ xóa được ${deletedIds.size}/${itemIds.length} mặt hàng trên máy chủ (có thể bị giới hạn quyền).`;
      console.error('deleteInventoryItemsDb:', errorMessage);
    }
  } catch (err) {
    syncedToServer = false;
    errorMessage = err instanceof Error ? err.message : String(err);
    console.error('deleteInventoryItemsDb error:', err);
  }

  if (deletedIds.size > 0) {
    const current = getLocalInventory();
    saveLocalInventory(current.filter(item => !deletedIds.has(item.id)));
  }

  return errorMessage
    ? { syncedToServer, deletedCount: deletedIds.size, error: errorMessage }
    : { syncedToServer, deletedCount: deletedIds.size };
}

export async function fetchInventoryCategoryCounts() {
  const rows = await allPages<{ CategoryName: string }>((from, to) =>
    supabase.from('InventoryItems').select('CategoryName').order('Id').range(from, to));
  const counts = new Map<string, number>();
  for (const { CategoryName: name } of rows) counts.set(name, (counts.get(name) ?? 0) + 1);
  return counts;
}
