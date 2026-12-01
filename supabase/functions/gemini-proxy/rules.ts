export const GEMINI_KEY_SECRET_NAME = 'gemini_api_key'; // secret-scan-ok

export const GEMINI_PROXY_METHODS = ['streamGenerateContent', 'generateContent'] as const;
export type GeminiProxyMethod = (typeof GEMINI_PROXY_METHODS)[number];

const MODEL_NAME_RE = /^[A-Za-z0-9._-]{1,80}$/;

export function validateProxyTarget(
  model: string | null,
  method: string | null,
): { ok: true; model: string; method: GeminiProxyMethod } | { ok: false; error: string } {
  const cleanMethod = (method ?? '').trim();
  if (!GEMINI_PROXY_METHODS.includes(cleanMethod as GeminiProxyMethod)) {
    return { ok: false, error: 'Phương thức Gemini không hợp lệ.' };
  }
  const cleanModel = (model ?? '').trim();
  if (!cleanModel || cleanModel === '.' || cleanModel === '..' || !MODEL_NAME_RE.test(cleanModel)) {
    return { ok: false, error: 'Tên mô hình Gemini không hợp lệ.' };
  }
  return { ok: true, model: cleanModel, method: cleanMethod as GeminiProxyMethod };
}

export function buildUpstreamGeminiUrl(model: string, method: GeminiProxyMethod): string {
  const base = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${method}`;
  return method === 'streamGenerateContent' ? `${base}?alt=sse` : base;
}

export function validateGeminiKeyInput(raw: unknown): { ok: true; key: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Vui lòng nhập khóa Gemini.' };
  }
  const key = raw.trim();
  if (!key) {
    return { ok: false, error: 'Vui lòng nhập khóa Gemini.' };
  }
  if (/\s/.test(key) || key.length < 10) {
    return { ok: false, error: 'Khóa Gemini không đúng định dạng.' };
  }
  return { ok: true, key };
}

export function canConfigureAiKey(role: unknown): boolean {
  return role === 'master_admin';
}

export function isKeyFresh(fetchedAtMs: number, nowMs: number, ttlMs = 60_000): boolean {
  return fetchedAtMs > 0 && nowMs >= fetchedAtMs && nowMs - fetchedAtMs < ttlMs;
}
