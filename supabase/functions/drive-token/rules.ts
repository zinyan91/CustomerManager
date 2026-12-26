// Phần thuần của Edge Function drive-token: quyết định ai nhận token nào, dựng JWT, đọc khóa PEM.
// Tách riêng khỏi index.ts (cần Deno) để chạy test bằng Vitest, cùng khuôn với admin-users/rules.ts.

export type Role = 'master_admin' | 'user_admin' | 'user';

export const ROLES: readonly Role[] = ['master_admin', 'user_admin', 'user'];

export const isRole = (value: unknown): value is Role => typeof value === 'string' && (ROLES as readonly string[]).includes(value);

export const isAdminRole = (role: Role | null): boolean => role === 'master_admin' || role === 'user_admin';

export const DRIVE_SCOPE_WRITE = 'https://www.googleapis.com/auth/drive';
export const DRIVE_SCOPE_READ = 'https://www.googleapis.com/auth/drive.readonly';
export const TOKEN_URL = 'https://oauth2.googleapis.com/token';

export type DriveAccess = 'write' | 'read';

export type DriveDecision = { allowed: true; access: DriveAccess } | { allowed: false; reason: string };

export interface QueryErrorLike {
  code?: string | null;
  message?: string | null;
}

export type UserModulesResult =
  | { ok: true; modules: readonly string[] | null; disabledFeatures: readonly string[] }
  | { ok: false; error: string };

const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205']);
const MISSING_COLUMN_CODES = new Set(['42703', 'PGRST204']);

export const isMissingTableError = (error: QueryErrorLike | null | undefined): boolean =>
  typeof error?.code === 'string' && MISSING_TABLE_CODES.has(error.code);

export const isMissingColumnError = (error: QueryErrorLike | null | undefined): boolean =>
  typeof error?.code === 'string' && MISSING_COLUMN_CODES.has(error.code);

export function isUserBanned(bannedUntil: string | null | undefined, nowMs = Date.now()): boolean {
  if (typeof bannedUntil !== 'string' || !bannedUntil.trim()) return false;
  const until = Date.parse(bannedUntil);
  return Number.isFinite(until) && until > nowMs;
}

export function resolveUserModulesRow(res: {
  data: { Modules?: unknown; DisabledFeatures?: unknown } | null;
  error: QueryErrorLike | null;
}): UserModulesResult {
  if (res.error) {
    if (isMissingTableError(res.error)) return { ok: true, modules: null, disabledFeatures: [] };
    return { ok: false, error: res.error.message || 'Không đọc được quyền module.' };
  }
  const rawModules = res.data?.Modules;
  const modules = Array.isArray(rawModules) ? rawModules.filter((v): v is string => typeof v === 'string') : null;
  const rawDisabled = res.data?.DisabledFeatures;
  const disabledFeatures = Array.isArray(rawDisabled)
    ? rawDisabled.filter((v): v is string => typeof v === 'string')
    : [];
  return { ok: true, modules, disabledFeatures };
}

export function decideDriveAccess(input: {
  role: Role | null;
  modules: readonly string[] | null;
  disabledFeatures?: readonly string[];
  banned?: boolean;
}): DriveDecision {
  if (input.banned) return { allowed: false, reason: 'Tài khoản đã bị khóa.' };
  if (!input.role) return { allowed: false, reason: 'Tài khoản chưa được phân quyền.' };
  if (isAdminRole(input.role)) return { allowed: true, access: 'write' };
  const disabled = input.disabledFeatures ?? [];
  const has = (m: string) => input.modules === null || input.modules.includes(m);
  const canStorage = has('storage') && !disabled.includes('storage');
  const canDispatch = has('dispatch') && !disabled.includes('dispatches') && !disabled.includes('dispatch');
  if (canStorage) return { allowed: true, access: 'write' };
  if (canDispatch) return { allowed: true, access: 'read' };
  return { allowed: false, reason: 'Tài khoản không có module Kho lưu trữ hay Văn thư.' };
}

export const scopeOf = (access: DriveAccess): string => (access === 'write' ? DRIVE_SCOPE_WRITE : DRIVE_SCOPE_READ);

/** Khóa riêng đọc từ biến môi trường hay JSON thường dính dấu nháy, dấu phẩy cuối hay "\\n" chữ thay cho xuống dòng. */
export function cleanPrivateKey(raw: string): string {
  let key = (raw || '').trim();
  if (key.endsWith(',')) key = key.slice(0, -1).trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) key = key.slice(1, -1);
  return key.replace(/\\n/g, '\n').trim();
}

/** PEM PKCS#8 thành byte để nạp vào Web Crypto. Ném lỗi tiếng Việt khi không đúng dạng. */
export function pemToPkcs8(pem: string): Uint8Array {
  const cleaned = cleanPrivateKey(pem);
  const match = cleaned.match(/-----BEGIN PRIVATE KEY-----([\s\S]+?)-----END PRIVATE KEY-----/); // secret-scan-ok
  if (!match) throw new Error('Khóa service account phải ở dạng PKCS#8 ("BEGIN PRIVATE KEY").');
  let binary: string;
  try {
    binary = atob(match[1].replace(/\s+/g, ''));
  } catch {
    throw new Error('Khóa service account có ký tự không hợp lệ.');
  }
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function base64UrlEncode(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface JwtClaims {
  iss: string;
  scope: string;
  aud: string;
  iat: number;
  exp: number;
}

/** Nội dung JWT đổi lấy access token (service account, sống tối đa 1 giờ). `nowSeconds` truyền vào để test. */
export function buildJwtClaims(email: string, access: DriveAccess, nowSeconds: number): JwtClaims {
  return { iss: email, scope: scopeOf(access), aud: TOKEN_URL, iat: nowSeconds, exp: nowSeconds + 3600 };
}

/** Phần "header.payload" cần ký của JWT RS256. */
export function jwtSigningInput(claims: JwtClaims): string {
  return `${base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64UrlEncode(JSON.stringify(claims))}`;
}

/** Token còn dùng được đủ lâu (còn trên `marginSeconds`) thì không cần xin lại. */
export function isTokenFresh(expiresAtSeconds: number, nowSeconds: number, marginSeconds = 300): boolean {
  return expiresAtSeconds > nowSeconds + marginSeconds;
}

export type DriveCredentials =
  | { mode: 'oauth'; clientId: string; clientSecret: string; refreshToken: string; rootFolderId: string }
  | { mode: 'service_account'; email: string; privateKey: string; rootFolderId: string };

export type CredentialsResult = { ok: true; credentials: DriveCredentials } | { ok: false; missing: string[] };

const OAUTH_SECRETS = ['GDRIVE_OAUTH_CLIENT_ID', 'GDRIVE_OAUTH_CLIENT_SECRET', 'GDRIVE_OAUTH_REFRESH_TOKEN'] as const;
const SA_SECRETS = ['GDRIVE_SA_EMAIL', 'GDRIVE_SA_PRIVATE_KEY', 'GDRIVE_SHARED_DRIVE_ID'] as const;

/**
 * Chọn cách xin token Drive từ secret. Có bất kỳ secret OAuth nào thì dùng tài khoản Google thật (My Drive),
 * thiếu cái nào báo cái đó; không có thì dùng service account với Shared Drive như trước.
 */
export function resolveDriveCredentials(env: (name: string) => string | undefined): CredentialsResult {
  const read = (name: string) => env(name)?.trim() || undefined;
  const missingOf = (names: readonly string[]) => names.filter((n) => !read(n));

  if (OAUTH_SECRETS.some((n) => read(n))) {
    const missing = missingOf(OAUTH_SECRETS);
    if (missing.length > 0) return { ok: false, missing };
    return {
      ok: true,
      credentials: {
        mode: 'oauth',
        clientId: read('GDRIVE_OAUTH_CLIENT_ID')!,
        clientSecret: read('GDRIVE_OAUTH_CLIENT_SECRET')!,
        refreshToken: read('GDRIVE_OAUTH_REFRESH_TOKEN')!,
        rootFolderId: read('GDRIVE_ROOT_FOLDER_ID') ?? 'root',
      },
    };
  }

  const missing = missingOf(SA_SECRETS);
  if (missing.length > 0) return { ok: false, missing: [...OAUTH_SECRETS] };
  return {
    ok: true,
    credentials: {
      mode: 'service_account',
      email: read('GDRIVE_SA_EMAIL')!,
      privateKey: read('GDRIVE_SA_PRIVATE_KEY')!,
      rootFolderId: read('GDRIVE_SHARED_DRIVE_ID')!,
    },
  };
}

/** Thân yêu cầu đổi refresh token lấy access token, thu hẹp phạm vi theo mức quyền của người gọi. */
export function refreshTokenBody(clientId: string, clientSecret: string, refreshToken: string, access: DriveAccess): Record<string, string> {
  return { grant_type: 'refresh_token', client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, scope: scopeOf(access) };
}
