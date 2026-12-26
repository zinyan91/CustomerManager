export const LOCAL_PII_CACHE_BASE_KEYS = [
  'customer_manager_statements_db',
  'customer_manager_retail_invoices_db',
  'customer_manager_disbursement_payees_db',
  'customer_manager_inventory_db',
  'customer_manager_inventory_debt_db',
  'CUSTOMER_MANAGER_SALE_CATALOGS_V1',
  'customer_manager_inventory_templates_v1',
  'cm_shopping_active_preset_v1',
  'cm_shopping_presets_list_v1',
  'cm_shopping_catalog_v1',
  'customer_manager_corporate_financial_v1',
] as const;

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> &
  Partial<Pick<Storage, 'length' | 'key'>>;

let activeUserId: string | null = null;
const seenUserIds = new Set<string>();

export function safeLocalStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof globalThis !== 'undefined' && (globalThis as { localStorage?: StorageLike }).localStorage) {
      return (globalThis as { localStorage?: StorageLike }).localStorage ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

export function getActiveCacheUserId(): string | null {
  return activeUserId;
}

export function setActiveCacheUserId(userId: string | null): void {
  const normalized = typeof userId === 'string' && userId.trim() ? userId.trim() : null;
  if (normalized) seenUserIds.add(normalized);
  activeUserId = normalized;
}

export function scopedCacheKey(baseKey: string): string {
  return activeUserId ? `${baseKey}:${activeUserId}` : baseKey;
}

function isPiiCacheKey(key: string): boolean {
  return LOCAL_PII_CACHE_BASE_KEYS.some(base => key === base || key.startsWith(`${base}:`));
}

function collectPiiKeys(storage: StorageLike): Set<string> {
  const keys = new Set<string>();
  for (const baseKey of LOCAL_PII_CACHE_BASE_KEYS) {
    keys.add(baseKey);
    if (activeUserId) keys.add(`${baseKey}:${activeUserId}`);
    for (const uid of seenUserIds) {
      keys.add(`${baseKey}:${uid}`);
    }
  }
  if (typeof storage.length === 'number' && typeof storage.key === 'function') {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && isPiiCacheKey(k)) keys.add(k);
    }
  }
  return keys;
}

export function clearAllLocalPiiCaches(storage: StorageLike | null = safeLocalStorage()): void {
  if (!storage) return;
  try {
    for (const k of collectPiiKeys(storage)) {
      storage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
}

function clearForeignLocalPiiCaches(keepUserId: string, storage: StorageLike | null = safeLocalStorage()): void {
  if (!storage) return;
  try {
    const keepSuffix = `:${keepUserId}`;
    for (const k of collectPiiKeys(storage)) {
      if (!k.endsWith(keepSuffix)) {
        storage.removeItem(k);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function syncLocalCacheUser(userId: string | null, storage?: StorageLike | null): void {
  const normalized = typeof userId === 'string' && userId.trim() ? userId.trim() : null;
  const targetStorage = storage === undefined ? safeLocalStorage() : storage;
  if (normalized === null) {
    clearAllLocalPiiCaches(targetStorage);
    activeUserId = null;
    return;
  }
  if (normalized === activeUserId) return;
  const previous = activeUserId;
  if (previous !== null) {
    clearAllLocalPiiCaches(targetStorage);
  } else {
    clearForeignLocalPiiCaches(normalized, targetStorage);
  }
  seenUserIds.add(normalized);
  activeUserId = normalized;
}
