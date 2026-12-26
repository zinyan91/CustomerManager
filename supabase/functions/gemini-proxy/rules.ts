export const GEMINI_PROXY_METHODS = ['streamGenerateContent', 'generateContent'] as const;
export type GeminiProxyMethod = (typeof GEMINI_PROXY_METHODS)[number];

export const ROLES = ['master_admin', 'user_admin', 'user'] as const;
export type Role = (typeof ROLES)[number];

const MODEL_NAME_RE = /^[A-Za-z0-9._-]{1,80}$/;

export const isRole = (value: unknown): value is Role =>
  typeof value === 'string' && (ROLES as readonly string[]).includes(value);

export function isUserBanned(bannedUntil: string | null | undefined, nowMs = Date.now()): boolean {
  if (typeof bannedUntil !== 'string' || !bannedUntil.trim()) return false;
  const until = Date.parse(bannedUntil);
  return Number.isFinite(until) && until > nowMs;
}

export type GeminiCallerDecision =
  | { allowed: true; role: Role }
  | { allowed: false; status: 403; code: 'ACCOUNT_BANNED' | 'ROLE_REQUIRED'; message: string };

export function checkGeminiCaller(input: {
  bannedUntil?: string | null;
  role: unknown;
  nowMs?: number;
}): GeminiCallerDecision {
  if (isUserBanned(input.bannedUntil, input.nowMs)) {
    return { allowed: false, status: 403, code: 'ACCOUNT_BANNED', message: 'Tài khoản đã bị khóa.' };
  }
  if (!isRole(input.role)) {
    return { allowed: false, status: 403, code: 'ROLE_REQUIRED', message: 'Tài khoản chưa được phân quyền.' };
  }
  return { allowed: true, role: input.role };
}

export function validateProxyTarget(
  model: string | null,
  method: string | null,
): { ok: true; model: string; method: GeminiProxyMethod } | { ok: false; error: string } {
  const cleanMethod = (method ?? '').trim();
  if (!GEMINI_PROXY_METHODS.includes(cleanMethod as GeminiProxyMethod)) {
    return { ok: false, error: 'Phương thức AI không hợp lệ.' };
  }
  const cleanModel = (model ?? '').trim();
  if (!cleanModel || cleanModel === '.' || cleanModel === '..' || !MODEL_NAME_RE.test(cleanModel)) {
    return { ok: false, error: 'Tên mô hình AI không hợp lệ.' };
  }
  return { ok: true, model: cleanModel, method: cleanMethod as GeminiProxyMethod };
}

export function canUseAntigravity(userId: string, ownerId: string | undefined, shared: boolean): boolean {
  return shared || userId === ownerId;
}

export const MAX_PROXY_BODY_BYTES = 15 * 1024 * 1024;

export interface PayloadTooLargeResult {
  ok: false;
  status: 413;
  code: 'PAYLOAD_TOO_LARGE';
  message: string;
}

const PAYLOAD_TOO_LARGE: PayloadTooLargeResult = {
  ok: false,
  status: 413,
  code: 'PAYLOAD_TOO_LARGE',
  message: 'Nội dung gửi lên vượt quá giới hạn 15 MB.',
};

export function checkContentLength(
  contentLengthHeader: string | null,
  maxBytes = MAX_PROXY_BODY_BYTES,
): { ok: true } | PayloadTooLargeResult {
  if (contentLengthHeader === null) return { ok: true };
  const trimmed = contentLengthHeader.trim();
  if (/^\d+$/.test(trimmed) && Number(trimmed) > maxBytes) {
    return PAYLOAD_TOO_LARGE;
  }
  return { ok: true };
}

export async function readBodyWithLimit(
  req: Request,
  maxBytes = MAX_PROXY_BODY_BYTES,
): Promise<{ ok: true; body: ArrayBuffer } | PayloadTooLargeResult> {
  const headerCheck = checkContentLength(req.headers.get('Content-Length'), maxBytes);
  if (!headerCheck.ok) return headerCheck;
  if (!req.body) return { ok: true, body: new ArrayBuffer(0) };

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return PAYLOAD_TOO_LARGE;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const buffer = new ArrayBuffer(total);
  const out = new Uint8Array(buffer);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, body: buffer };
}
