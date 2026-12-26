import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { INVENTORY_TEMPLATES } from '../../data/inventoryTemplates';
import { scopedCacheKey, setActiveCacheUserId } from '../localCacheScope';

const h = vi.hoisted(() => ({
  mode: 'online' as 'online' | 'offline',
  rows: [] as Record<string, unknown>[],
  upsert: vi.fn(),
  deleteFn: vi.fn(),
  deleteRows: [] as Record<string, unknown>[],
}));

vi.mock('../supabase', () => {
  const dbError = { message: 'Lỗi kết nối CSDL' };
  const makeFrom = () => ({
    select: () => ({
      order: () => ({
        order: () => ({
          range: () => Promise.resolve(
            h.mode === 'offline'
              ? { data: null, error: dbError }
              : { data: h.rows, error: null },
          ),
        }),
      }),
    }),
    upsert: (payload: unknown) => h.upsert(payload),
    delete: () => {
      h.deleteFn();
      return {
        eq: () => ({
          select: () => Promise.resolve(
            h.mode === 'offline'
              ? { data: null, error: dbError }
              : { data: h.deleteRows, error: null },
          ),
        }),
        neq: () => Promise.resolve({ error: null }),
      };
    },
  });
  return {
    supabase: {
      from: () => makeFrom(),
    },
  };
});

import {
  DEFAULT_TEMPLATE_IDS,
  deleteInventoryTemplateFromCloud,
  fetchInventoryTemplatesFromCloud,
  loadInventoryTemplates,
  resetInventoryTemplates,
  resetInventoryTemplatesToCloud,
  saveInventoryTemplates,
} from '../templateStore';

describe('templateStore (H15, M2, M11)', () => {
  const store: Record<string, string> = {};

  beforeEach(() => {
    for (const k in store) delete store[k];
    h.mode = 'online';
    h.rows = [];
    h.deleteRows = [];
    h.upsert.mockReset().mockResolvedValue({ error: null });
    h.deleteFn.mockReset();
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

  it('resetInventoryTemplatesToCloud chỉ upsert các mẫu mặc định, tuyệt đối không xóa mẫu tùy chỉnh dùng chung', async () => {
    const res = await resetInventoryTemplatesToCloud();

    expect(res.syncedToServer).toBe(true);
    expect(h.deleteFn).not.toHaveBeenCalled();
    expect(h.upsert).toHaveBeenCalledTimes(1);
    const upsertedIds = (h.upsert.mock.calls[0][0] as { Id: string }[]).map(r => r.Id);
    expect(upsertedIds).toEqual(DEFAULT_TEMPLATE_IDS);
  });

  it('resetInventoryTemplates giữ lại mẫu tùy chỉnh cục bộ và khôi phục mẫu mặc định', () => {
    const customTpl = { id: 'tpl_custom_room', name: 'Ngành hàng tùy chỉnh', items: [] };
    saveInventoryTemplates([
      { ...INVENTORY_TEMPLATES[0], name: 'Đã bị sửa' },
      customTpl,
    ]);

    const result = resetInventoryTemplates();

    expect(result.some(t => t.id === 'tpl_custom_room')).toBe(true);
    expect(result.find(t => t.id === INVENTORY_TEMPLATES[0].id)?.name).toBe(INVENTORY_TEMPLATES[0].name);
    expect(h.deleteFn).not.toHaveBeenCalled();
  });

  it('fetchInventoryTemplatesFromCloud khi DB trả thành công [] thì cập nhật cache [] và không hồi sinh cache cũ', async () => {
    setActiveCacheUserId('user-tpl');
    store[scopedCacheKey('customer_manager_inventory_templates_v1')] = JSON.stringify([
      { id: 'stale', name: 'Mẫu cũ', items: [] },
    ]);
    h.mode = 'online';
    h.rows = [];

    const fetched = await fetchInventoryTemplatesFromCloud();

    expect(fetched).toEqual([]);
    expect(JSON.parse(store[scopedCacheKey('customer_manager_inventory_templates_v1')])).toEqual([]);
    expect(loadInventoryTemplates()).toEqual([]);
  });

  it('deleteInventoryTemplateFromCloud phát hiện RLS chặn 0 dòng và báo syncedToServer=false', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    h.mode = 'online';
    h.deleteRows = [];

    const blocked = await deleteInventoryTemplateFromCloud('tpl_custom_1');
    expect(blocked.syncedToServer).toBe(false);
    expect(blocked.error).toBeTruthy();

    h.deleteRows = [{ Id: 'tpl_custom_1' }];
    const ok = await deleteInventoryTemplateFromCloud('tpl_custom_1');
    expect(ok.syncedToServer).toBe(true);
  });
});
