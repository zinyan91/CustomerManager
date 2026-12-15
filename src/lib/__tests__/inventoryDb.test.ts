import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fetchInventoryItemsDb, saveInventoryItemDb, deleteInventoryItemDb } from '../inventoryDb';
import type { InventoryItem } from '../inventory';

vi.mock('../supabase', () => {
  const dbError = { message: 'CSDL khong kha dung trong moi truong test' };
  const failResult = { data: null, error: dbError };
  const chain: any = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    range: () => chain,
    delete: () => chain,
    upsert: () => Promise.resolve(failResult),
    then: (onFulfilled: any, onRejected?: any) =>
      Promise.resolve(failResult).then(onFulfilled, onRejected),
  };
  return {
    supabase: {
      from: () => chain,
    },
  };
});

describe('inventoryDb store and API fallback', () => {
  const store: Record<string, string> = {};

  beforeEach(() => {
    for (const k in store) delete store[k];
    globalThis.localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = String(v); },
      removeItem: (k: string) => { delete store[k]; },
      clear: () => { for (const k in store) delete store[k]; },
      length: 0,
      key: () => null,
    };
  });

  it('should save and fetch items locally when DB is fallback', async () => {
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

    await saveInventoryItemDb(item, 'Nông sản');
    const items = await fetchInventoryItemsDb();
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].name).toBe('Lúa Nếp 5421');
  });

  it('should delete item from store', async () => {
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
});

it('không dùng bộ nhớ đệm chung khi đọc nhóm thất bại', async () => {
  await expect(fetchInventoryItemsDb('HTK Spa')).rejects.toThrow('CSDL khong kha dung');
});
