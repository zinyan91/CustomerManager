import { supabase } from '../supabase';

export type GeminiProxyMethod = 'streamGenerateContent' | 'generateContent';

export interface GeminiProxyEndpoint {
  url: string;
  headers: Record<string, string>;
}

export interface ProxyErrorPayload {
  code?: string;
  message?: string;
}

export function buildGeminiProxyUrl(supabaseUrl: string, model: string, method: GeminiProxyMethod): string {
  const base = supabaseUrl.trim().replace(/\/+$/, '');
  return `${base}/functions/v1/gemini-proxy?model=${encodeURIComponent(model)}&method=${encodeURIComponent(method)}`;
}

export function parseProxyErrorPayload(rawText: string): ProxyErrorPayload {
  if (!rawText) return {};
  try {
    const parsed = JSON.parse(rawText) as {
      error?: string | { code?: unknown; message?: unknown };
      code?: unknown;
      message?: unknown;
    };
    if (typeof parsed.error === 'string') {
      return {
        code: typeof parsed.code === 'string' ? parsed.code : undefined,
        message: parsed.error,
      };
    }
    const errObj = parsed.error && typeof parsed.error === 'object' ? parsed.error : undefined;
    const code = typeof errObj?.code === 'string' ? errObj.code : typeof parsed.code === 'string' ? parsed.code : undefined;
    const message =
      typeof errObj?.message === 'string'
        ? errObj.message
        : typeof parsed.message === 'string'
          ? parsed.message
          : undefined;
    return { code, message };
  } catch {
    return {};
  }
}

export function classifyGeminiFailure(response: Response, code?: string) {
  const { status } = response;
  const authRequired = status === 401;
  const notConfigured = status === 428 || code === 'AI_NOT_CONFIGURED';
  const proxyMissing = status === 404 && code === 'NOT_FOUND';
  const modelGone = status === 404 && !proxyMissing;
  const transient = status === 408 || status === 429 || status >= 500;
  return { authRequired, notConfigured, proxyMissing, modelGone, transient };
}

export function isGeminiTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError');
}

export async function resolveGeminiProxyEndpoint(
  model: string,
  method: GeminiProxyMethod,
): Promise<GeminiProxyEndpoint> {
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Thiếu cấu hình Supabase (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
  }

  const { data, error } = await supabase.auth.getSession();
  const accessToken = data?.session?.access_token;
  if (error || !accessToken) {
    throw new Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
  }

  return {
    url: buildGeminiProxyUrl(supabaseUrl, model, method),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      apikey: supabaseAnonKey,
    },
  };
}
