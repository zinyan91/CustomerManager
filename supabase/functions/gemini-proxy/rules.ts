export const GEMINI_PROXY_METHODS = ['streamGenerateContent', 'generateContent'] as const;
export type GeminiProxyMethod = (typeof GEMINI_PROXY_METHODS)[number];

const MODEL_NAME_RE = /^[A-Za-z0-9._-]{1,80}$/;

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
