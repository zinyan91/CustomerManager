import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { scopedCacheKey, setActiveCacheUserId } from '../localCacheScope';

const dbMock = vi.hoisted(() => ({
  mode: 'online' as 'online' | 'offline',
  rows: [] as Record<string, unknown>[],
  deletedRows: [] as Record<string, unknown>[],
}));

vi.mock('../supabase', () => {
  const dbError = { message: 'CSDL không khả dụng' };
  return {
    supabase: {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: () => Promise.resolve(
                dbMock.mode === 'offline'
                  ? { data: null, error: dbError }
                  : { data: dbMock.rows, error: null },
              ),
            }),
          }),
        }),
        upsert: () => Promise.resolve(
          dbMock.mode === 'offline'
            ? { data: null, error: dbError }
            : { data: null, error: null },
        ),
        delete: () => ({
          eq: () => ({
            select: () => Promise.resolve(
              dbMock.mode === 'offline'
                ? { data: null, error: dbError }
                : { data: dbMock.deletedRows, error: null },
            ),
          }),
        }),
      }),
    },
  };
});

import {
  loadSaleCatalogs,
  saveSaleCatalog,
  deleteSaleCatalog,
  resetSaleCatalogs,
  fetchSaleCatalogsFromCloud,
  deleteSaleCatalogFromCloud,
  BUILTIN_SALE_CATALOGS,
  type SaleCatalogProfile,
} from '../saleCatalogStore';

describe('saleCatalogStore', () => {
  const store: Record<string, string> = {};

  beforeEach(() => {
    for (const k in store) delete store[k];
    dbMock.mode = 'online';
    dbMock.rows = [];
    dbMock.deletedRows = [{ Id: 'to-delete' }];
    setActiveCacheUserId(null);
    globalThis.localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v; },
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

  it('loads builtin catalogs when storage is empty', () => {
    const list = loadSaleCatalogs();
    expect(list.length).toBe(BUILTIN_SALE_CATALOGS.length);
    expect(list.some(c => c.id === 'wood-furniture')).toBe(true);
    expect(list.some(c => c.id === 'grocery-supermarket')).toBe(true);
    expect(list.some(c => c.id === 'spa-cosmetics')).toBe(true);
    expect(list.some(c => c.id === 'building-materials')).toBe(true);
    expect(list.some(c => c.id === 'agriculture-feed')).toBe(true);
  });

  it('can add a new custom catalog profile', () => {
    const custom: SaleCatalogProfile = {
      id: 'custom-hardware-store',
      name: '🔩 Cửa Hàng Kim Khí & Điện Nước',
      category: 'Kim khí',
      items: [
        { id: 'h-1', name: 'Máy khoan bê tông Bosch', unit: 'Bộ', quantity: 5, price: 2100000 },
        { id: 'h-2', name: 'Ống nhựa Tiền Phong D90', unit: 'Cây 4m', quantity: 50, price: 145000 },
      ],
    };

    const updated = saveSaleCatalog(custom);
    expect(updated.some(c => c.id === 'custom-hardware-store')).toBe(true);

    const reloaded = loadSaleCatalogs();
    const found = reloaded.find(c => c.id === 'custom-hardware-store');
    expect(found).toBeDefined();
    expect(found?.items.length).toBe(2);
    expect(found?.items[0].name).toBe('Máy khoan bê tông Bosch');
  });

  it('can update an existing catalog profile', () => {
    const custom: SaleCatalogProfile = {
      id: 'custom-clothing',
      name: '👗 Shop Quần Áo Thời Trang',
      category: 'May mặc',
      items: [
        { id: 'c-1', name: 'Áo thun cotton', unit: 'Cái', quantity: 100, price: 150000 },
      ],
    };
    saveSaleCatalog(custom);

    const updatedCustom: SaleCatalogProfile = {
      ...custom,
      name: '👗 Shop Thời Trang Nam Nữ',
      items: [
        ...custom.items,
        { id: 'c-2', name: 'Quần jeans co giãn', unit: 'Cái', quantity: 80, price: 320000 },
      ],
    };
    const afterUpdate = saveSaleCatalog(updatedCustom);
    const found = afterUpdate.find(c => c.id === 'custom-clothing');
    expect(found?.name).toBe('👗 Shop Thời Trang Nam Nữ');
    expect(found?.items.length).toBe(2);
  });

  it('can delete a custom catalog', () => {
    const custom: SaleCatalogProfile = {
      id: 'to-delete',
      name: 'Tạm',
      category: 'Khác',
      items: [],
    };
    saveSaleCatalog(custom);
    expect(loadSaleCatalogs().some(c => c.id === 'to-delete')).toBe(true);

    deleteSaleCatalog('to-delete');
    expect(loadSaleCatalogs().some(c => c.id === 'to-delete')).toBe(false);
  });

  it('can reset to builtin defaults', () => {
    saveSaleCatalog({ id: 'temp-1', name: 'Temp', category: 'Temp', items: [] });
    expect(loadSaleCatalogs().length).toBe(BUILTIN_SALE_CATALOGS.length + 1);

    const resetList = resetSaleCatalogs();
    expect(resetList.length).toBe(BUILTIN_SALE_CATALOGS.length);
    expect(loadSaleCatalogs().some(c => c.id === 'temp-1')).toBe(false);
  });

  it('fetchSaleCatalogsFromCloud khi DB trả thành công [] không hồi sinh danh mục cũ trong localStorage', async () => {
    setActiveCacheUserId('user-sale');
    store[scopedCacheKey('CUSTOMER_MANAGER_SALE_CATALOGS_V1')] = JSON.stringify([
      ...BUILTIN_SALE_CATALOGS,
      { id: 'stale-custom', name: 'Đã xóa trên server', category: 'Cũ', items: [] },
    ]);
    dbMock.mode = 'online';
    dbMock.rows = [];

    const fetched = await fetchSaleCatalogsFromCloud();

    expect(fetched.some(c => c.id === 'stale-custom')).toBe(false);
    expect(fetched).toHaveLength(BUILTIN_SALE_CATALOGS.length);
  });

  it('deleteSaleCatalogFromCloud phát hiện RLS chặn 0 dòng', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    dbMock.mode = 'online';
    dbMock.deletedRows = [];

    const res = await deleteSaleCatalogFromCloud('blocked-id');
    expect(res.syncedToServer).toBe(false);
    expect(res.error).toBeTruthy();
  });
});
