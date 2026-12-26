import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  fetchInventoryItemsDb,
  saveInventoryItemDb,
  deleteInventoryItemDb,
  deleteInventoryItemsDb,
} from '../inventoryDb';
import { scopedCacheKey, setActiveCacheUserId } from '../localCacheScope';
import type { InventoryItem } from '../inventory';

const dbMock = vi.hoisted(() => ({
  mode: 'offline' as 'offline' | 'online',
  rows: [] as Record<string, unknown>[],
  deletedRows: [] as Record<string, unknown>[],
}));

vi.mock('../supabase', () => {
  const dbError = { message: 'CSDL khong kha dung trong moi truong test' };
  const makeFrom = () => {
    let op: 'select' | 'delete' = 'select';
    const chain: any = {
      select: () => {
        if (op === 'delete') {
          return Promise.resolve(
            dbMock.mode === 'offline'
              ? { data: null, error: dbError }
              : { data: dbMock.deletedRows, error: null },
          );
        }
        return chain;
      },
      eq: () => chain,
      in: () => chain,
      order: () => chain,
      range: () => Promise.resolve(
        dbMock.mode === 'offline'
          ? { data: null, error: dbError }
          : { data: dbMock.rows, error: null },
      ),
      delete: () => {
        op = 'delete';
        return chain;
      },
      upsert: () => Promise.resolve(
        dbMock.mode === 'offline'
          ? { data: null, error: dbError }
          : { data: null, error: null },
      ),
    };
    return chain;
  };
  return {
    supabase: {
      from: () => makeFrom(),
    },
  };
});

describe('inventoryDb store and API fallback', () => {
  const store: Record<string, string> = {};

  beforeEach(() => {
    for (const k in store) delete store[k];
    dbMock.mode = 'offline';
    dbMock.rows = [];
    dbMock.deletedRows = [];
    setActiveCacheUserId(null);
    globalThis.localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = String(v); },
      removeItem: (k: string) => { delete store[k]; },
      clear: () => { for (const k in store) delete store[k]; },
      get length() { return Object.keys(store).length; },
      key: (i: number) => Object.keys(store)[i] ?? null,
    };
  });

  afterEach(() => {
    setActiveCacheUserId(null);
    vi.restoreAllMocks();
  });

  it('should save and fetch items locally when DB is fallback', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const item: InventoryItem = {
      id: 'inv-test-1',
      code: 'SP01',
      name: 'Lúa Nếp 5421',
      unit: 'Bao',
      unitPrice: 350000,
      beginningQty: 10,
      importQty: 50,
      exportQty: 10,
    };

    const res = await saveInventoryItemDb(item, 'Nông sản');
    expect(res.syncedToServer).toBe(false);
    const items = await fetchInventoryItemsDb();
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].name).toBe('Lúa Nếp 5421');
  });

  it('should delete item from store on offline fallback', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const item: InventoryItem = {
      id: 'inv-test-2',
      code: 'SP02',
      name: 'Gạo ST25',
      unit: 'Kg',
      unitPrice: 28000,
      beginningQty: 100,
      importQty: 0,
      exportQty: 20,
    };

    await saveInventoryItemDb(item);
    let items = await fetchInventoryItemsDb();
    expect(items.find(i => i.id === 'inv-test-2')).toBeTruthy();

    await deleteInventoryItemDb('inv-test-2');
    items = await fetchInventoryItemsDb();
    expect(items.find(i => i.id === 'inv-test-2')).toBeFalsy();
  });

  it('DB trả thành công [] xóa sạch cache cũ và trả []', async () => {
    setActiveCacheUserId('user-inv');
    store[scopedCacheKey('customer_manager_inventory_db')] = JSON.stringify([{ id: 'stale-1', name: 'Cũ' }]);
    dbMock.mode = 'online';
    dbMock.rows = [];

    const items = await fetchInventoryItemsDb();
    expect(items).toEqual([]);
    expect(JSON.parse(store[scopedCacheKey('customer_manager_inventory_db')])).toEqual([]);
  });

  it('deleteInventoryItemDb phát hiện RLS chặn 0 dòng và không xóa cache', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    store['customer_manager_inventory_db'] = JSON.stringify([{ id: 'rls-1', name: 'Còn nguyên' }]);
    dbMock.mode = 'online';
    dbMock.deletedRows = [];

    const res = await deleteInventoryItemDb('rls-1');
    expect(res.syncedToServer).toBe(false);
    expect(res.error).toBeTruthy();
    expect(JSON.parse(store['customer_manager_inventory_db'])).toHaveLength(1);
  });

  it('deleteInventoryItemsDb xóa lô với .select(Id) và phát hiện xóa thiếu dòng', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    store['customer_manager_inventory_db'] = JSON.stringify([
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
    ]);
    dbMock.mode = 'online';
    dbMock.deletedRows = [{ Id: 'a' }];

    const partial = await deleteInventoryItemsDb(['a', 'b']);
    expect(partial.syncedToServer).toBe(false);
    expect(partial.deletedCount).toBe(1);
    expect(JSON.parse(store['customer_manager_inventory_db']).map((i: InventoryItem) => i.id)).toEqual(['b']);

    dbMock.deletedRows = [{ Id: 'b' }];
    const full = await deleteInventoryItemsDb(['b']);
    expect(full.syncedToServer).toBe(true);
    expect(full.deletedCount).toBe(1);
    expect(JSON.parse(store['customer_manager_inventory_db'])).toEqual([]);
  });
});

it('không dùng bộ nhớ đệm chung khi đọc nhóm thất bại', async () => {
  dbMock.mode = 'offline';
  await expect(fetchInventoryItemsDb('HTK Spa')).rejects.toThrow('CSDL khong kha dung');
});
