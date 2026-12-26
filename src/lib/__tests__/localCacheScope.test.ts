import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  LOCAL_PII_CACHE_BASE_KEYS,
  clearAllLocalPiiCaches,
  getActiveCacheUserId,
  scopedCacheKey,
  setActiveCacheUserId,
  syncLocalCacheUser,
} from '../localCacheScope';
import { CORPORATE_FINANCIAL_STORAGE_KEY, createSampleCorporateProfile } from '../corporateFinancialDefaults';
import { loadSavedFinancialProfile } from '../ai/financialContext';

function createMemoryStorage(withKeyEnumeration = true) {
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return withKeyEnumeration ? data.size : 0;
    },
    key(index: number) {
      if (!withKeyEnumeration) return null;
      return Array.from(data.keys())[index] ?? null;
    },
    getItem(k: string) {
      return data.has(k) ? data.get(k)! : null;
    },
    setItem(k: string, v: string) {
      data.set(k, String(v));
    },
    removeItem(k: string) {
      data.delete(k);
    },
    clear() {
      data.clear();
    },
  };
  return { storage, data };
}

describe('localCacheScope (M2 - chặn rò rỉ PII localStorage)', () => {
  beforeEach(() => {
    setActiveCacheUserId(null);
  });

  afterEach(() => {
    setActiveCacheUserId(null);
  });

  it('gắn userId vào khóa cache khi có phiên đăng nhập và trả khóa gốc khi null', () => {
    expect(getActiveCacheUserId()).toBeNull();
    expect(scopedCacheKey('customer_manager_statements_db')).toBe('customer_manager_statements_db');

    setActiveCacheUserId('user-a');
    expect(getActiveCacheUserId()).toBe('user-a');
    expect(scopedCacheKey('customer_manager_statements_db')).toBe('customer_manager_statements_db:user-a');
  });

  it('clearAllLocalPiiCaches xóa sạch cả khóa cũ không prefix lẫn khóa gắn userId của mọi store', () => {
    const { storage, data } = createMemoryStorage(true);
    for (const base of LOCAL_PII_CACHE_BASE_KEYS) {
      storage.setItem(base, 'legacy-pii');
      storage.setItem(`${base}:user-a`, 'user-a-pii');
      storage.setItem(`${base}:user-b`, 'user-b-pii');
    }
    storage.setItem('unrelated_theme_key', 'dark');

    setActiveCacheUserId('user-a');
    clearAllLocalPiiCaches(storage);

    for (const base of LOCAL_PII_CACHE_BASE_KEYS) {
      expect(data.has(base)).toBe(false);
      expect(data.has(`${base}:user-a`)).toBe(false);
      expect(data.has(`${base}:user-b`)).toBe(false);
    }
    expect(data.get('unrelated_theme_key')).toBe('dark');
  });

  it('clearAllLocalPiiCaches vẫn xóa khóa legacy và khóa user đã thấy ngay cả khi Storage không hỗ trợ key()', () => {
    const { storage, data } = createMemoryStorage(false);
    setActiveCacheUserId('user-a');
    storage.setItem('customer_manager_statements_db', 'legacy');
    storage.setItem(scopedCacheKey('customer_manager_statements_db'), 'scoped-a');

    clearAllLocalPiiCaches(storage);

    expect(data.has('customer_manager_statements_db')).toBe(false);
    expect(data.has('customer_manager_statements_db:user-a')).toBe(false);
  });

  it('đổi tài khoản hoặc đăng xuất xóa sạch cache PII của tài khoản trước và chặn tài khoản sau đọc nhầm', () => {
    const { storage, data } = createMemoryStorage(true);
    const profileA = createSampleCorporateProfile();
    profileA.name = 'CÔNG TY KHÁCH HÀNG A';

    syncLocalCacheUser('user-a', storage);
    storage.setItem(scopedCacheKey(CORPORATE_FINANCIAL_STORAGE_KEY), JSON.stringify(profileA));
    storage.setItem(scopedCacheKey('customer_manager_disbursement_payees_db'), JSON.stringify([{ FullName: 'NGUYỄN VĂN A' }]));
    expect(loadSavedFinancialProfile(storage)?.name).toBe('CÔNG TY KHÁCH HÀNG A');

    // Chuyển sang tài khoản B
    syncLocalCacheUser('user-b', storage);
    expect(getActiveCacheUserId()).toBe('user-b');
    expect(data.has(`${CORPORATE_FINANCIAL_STORAGE_KEY}:user-a`)).toBe(false);
    expect(data.has('customer_manager_disbursement_payees_db:user-a')).toBe(false);
    expect(loadSavedFinancialProfile(storage)).toBeNull();

    // Lưu dữ liệu cho user B rồi đăng xuất
    const profileB = createSampleCorporateProfile();
    profileB.name = 'CÔNG TY KHÁCH HÀNG B';
    storage.setItem(scopedCacheKey(CORPORATE_FINANCIAL_STORAGE_KEY), JSON.stringify(profileB));
    expect(loadSavedFinancialProfile(storage)?.name).toBe('CÔNG TY KHÁCH HÀNG B');

    syncLocalCacheUser(null, storage);
    expect(getActiveCacheUserId()).toBeNull();
    expect(data.has(`${CORPORATE_FINANCIAL_STORAGE_KEY}:user-b`)).toBe(false);
    expect(loadSavedFinancialProfile(storage)).toBeNull();
  });

  it('tải lại trang cùng tài khoản giữ bản nháp riêng của user đó nhưng vẫn dọn khóa legacy và user khác', () => {
    const { storage, data } = createMemoryStorage(true);
    storage.setItem('customer_manager_corporate_financial_v1', 'legacy');
    storage.setItem('customer_manager_corporate_financial_v1:user-old', 'other');
    storage.setItem('customer_manager_corporate_financial_v1:user-a', 'mine');

    syncLocalCacheUser('user-a', storage);

    expect(data.has('customer_manager_corporate_financial_v1')).toBe(false);
    expect(data.has('customer_manager_corporate_financial_v1:user-old')).toBe(false);
    expect(data.get('customer_manager_corporate_financial_v1:user-a')).toBe('mine');
  });
});
