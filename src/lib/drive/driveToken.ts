import { supabase } from '../supabase';
import type { DriveAccess, DriveContext } from './driveTypes';
import { runWithTimeout } from '../asyncTimeout';

const FUNCTION_NAME = 'drive-token';
/** Xin token mới khi còn ít hơn ngần này mili giây. */
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

const MSG_NOT_DEPLOYED =
  'Chưa triển khai Edge Function "drive-token" trên Supabase nên chưa dùng được Google Drive. Liên hệ người phụ trách kỹ thuật (xem docs/superpowers/specs/2026-10-08-kho-luu-tru-google-drive-design.md).';

interface InvokeError {
  message?: string;
  context?: { status?: number; json?: () => Promise<unknown> };
}

async function describeInvokeError(error: InvokeError): Promise<string> {
  const status = error.context?.status;
  if (status === 404) return MSG_NOT_DEPLOYED;
  try {
    const body = (await error.context?.json?.()) as { error?: string } | undefined;
    if (body?.error) return body.error;
  } catch {
    // Phản hồi không phải JSON: dùng thông điệp chung bên dưới
  }
  if (status === 401) return 'Phiên đăng nhập hết hạn. Hãy đăng nhập lại.';
  return `Không lấy được quyền truy cập Google Drive: ${error.message ?? 'lỗi không rõ'}`;
}

/** Đọc phản hồi của drive-token. Thiếu trường nào thì báo lỗi, không đoán. */
export function parseDriveAccess(raw: unknown): DriveAccess {
  const d = raw as (Partial<DriveAccess> & { driveId?: unknown }) | null;
  // Bản hàm cũ (Shared Drive) trả driveId; bản mới trả rootFolderId.
  const rootFolderId = d?.rootFolderId ?? d?.driveId;
  if (
    !d || typeof d.accessToken !== 'string' || !d.accessToken || typeof d.expiresAt !== 'number' || !Number.isFinite(d.expiresAt) ||
    (d.access !== 'write' && d.access !== 'read') || typeof rootFolderId !== 'string' || !rootFolderId
  ) {
    throw new Error('Máy chủ trả về quyền truy cập Google Drive không hợp lệ.');
  }
  return { accessToken: d.accessToken, expiresAt: d.expiresAt, access: d.access, rootFolderId };
}

export const isAccessFresh = (access: DriveAccess, now = Date.now()): boolean => access.expiresAt > now + REFRESH_MARGIN_MS;

type Fetcher = (signal: AbortSignal) => Promise<DriveAccess>;
type TokenStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const SESSION_KEY = 'cm_drive_access';

const defaultSessionStore = (): TokenStore | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
};

function readStoredAccess(
  store: TokenStore | null,
  now: number,
  expectedUserId: string | null,
  scoped: boolean,
): DriveAccess | null {
  if (!store) return null;
  if (scoped && !expectedUserId) return null;
  try {
    const raw = store.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { userId?: unknown; access?: unknown } | null;
    if (!parsed || typeof parsed !== 'object' || !('userId' in parsed) || !parsed.access || typeof parsed.access !== 'object') {
      store.removeItem(SESSION_KEY);
      return null;
    }
    const storedUserId = parsed.userId === null
      ? null
      : (typeof parsed.userId === 'string' && parsed.userId ? parsed.userId : undefined);
    if (storedUserId === undefined || storedUserId !== expectedUserId) {
      store.removeItem(SESSION_KEY);
      return null;
    }
    const access = parseDriveAccess(parsed.access);
    if (isAccessFresh(access, now)) return access;
    store.removeItem(SESSION_KEY);
  } catch {
    try {
      store.removeItem(SESSION_KEY);
    } catch {
      // Bộ nhớ phiên không ghi được: bỏ qua
    }
  }
  return null;
}

function writeStoredAccess(store: TokenStore | null, access: DriveAccess, userId: string | null): void {
  if (!store) return;
  try {
    store.setItem(SESSION_KEY, JSON.stringify({ userId, access }));
  } catch {
    // Đầy hoặc khóa bộ nhớ phiên: vẫn giữ trong RAM
  }
}

export function clearStoredAccess(store: TokenStore | null = defaultSessionStore()): void {
  if (!store) return;
  try {
    store.removeItem(SESSION_KEY);
  } catch {
    // Bộ nhớ phiên bị khóa: bỏ qua
  }
}

export function createAccessCache(
  fetcher: Fetcher,
  now: () => number = Date.now,
  store: TokenStore | null = null,
  getUserId?: () => string | null,
): Pick<DriveContext, 'getAccess' | 'invalidate'> {
  const scoped = getUserId !== undefined;
  let current: { userId: string | null; access: DriveAccess } | null = null;
  let inflight: { userId: string | null; promise: Promise<DriveAccess> } | null = null;
  let generation = 0;

  const invalidate = () => {
    generation++;
    current = null;
    inflight = null;
    clearStoredAccess(store);
  };

  return {
    getAccess: async () => {
      const uid = getUserId ? getUserId() : null;
      const t = now();

      if (current && current.userId !== uid) current = null;
      if (inflight && inflight.userId !== uid) inflight = null;

      if (scoped && uid === null) {
        clearStoredAccess(store);
        return runWithTimeout(fetcher, 20_000, 'Máy chủ cấp quyền Google Drive phản hồi quá chậm. Thử tải lại kho.');
      }

      if (current && isAccessFresh(current.access, t)) return current.access;
      const stored = readStoredAccess(store, t, uid, scoped);
      if (stored) {
        current = { userId: uid, access: stored };
        return stored;
      }
      if (!inflight) {
        const reqGeneration = generation;
        const reqUserId = uid;
        const promise = runWithTimeout(fetcher, 20_000, 'Máy chủ cấp quyền Google Drive phản hồi quá chậm. Thử tải lại kho.')
          .then((a) => {
            if (generation === reqGeneration && (getUserId ? getUserId() : null) === reqUserId) {
              current = { userId: reqUserId, access: a };
              writeStoredAccess(store, a, reqUserId);
            }
            return a;
          })
          .finally(() => {
            if (inflight?.promise === promise) inflight = null;
          });
        inflight = { userId: reqUserId, promise };
      }
      return inflight.promise;
    },
    invalidate,
  };
}

async function fetchAccessFromFunction(signal: AbortSignal): Promise<DriveAccess> {
  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, { body: {}, signal });
  if (error) throw new Error(await describeInvokeError(error as InvokeError));
  const res = data as { ok?: boolean; error?: string; data?: unknown } | null;
  if (!res?.ok) throw new Error(res?.error ?? 'Máy chủ trả về phản hồi không hợp lệ.');
  return parseDriveAccess(res.data);
}

let activeUserId: string | null = null;

const shared = createAccessCache(fetchAccessFromFunction, Date.now, defaultSessionStore(), () => activeUserId);

export const driveContext: DriveContext = { getAccess: shared.getAccess, invalidate: shared.invalidate };

export function clearDriveAccess(): void {
  activeUserId = null;
  shared.invalidate();
}

export function syncDriveAccessUser(userId: string | null): void {
  if (userId === null) {
    activeUserId = null;
    shared.invalidate();
    return;
  }
  if (userId === activeUserId) return;
  const previous = activeUserId;
  activeUserId = userId;
  if (previous !== null) shared.invalidate();
}
