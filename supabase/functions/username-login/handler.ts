import { isValidUsername, normalizeUsername } from '../_shared/username.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

export interface UsernameLoginDependencies {
  consumeAttempt: (username: string, clientIp: string | null) => Promise<boolean>;
  resolveEmail: (username: string) => Promise<string | null>;
  authenticate: (email: string, password: string) => Promise<unknown | null>;
}

export interface UsernameLoginOptions {
  minFailureMs?: number;
  allowedOrigins?: string | readonly string[];
}

const INVALID = 'Tên đăng nhập hoặc mật khẩu không chính xác.';
const IP_PATTERN = /^[0-9a-fA-F:.]{2,64}$/;

export function extractClientIp(req: Request): string | null {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp && IP_PATTERN.test(cfIp)) return cfIp;

  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first && IP_PATTERN.test(first)) return first;
  }

  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp && IP_PATTERN.test(realIp)) return realIp;

  return null;
}

async function waitRemaining(startedAt: number, minMs: number): Promise<void> {
  if (minMs <= 0) return;
  const remaining = minMs - (Date.now() - startedAt);
  if (remaining > 0) {
    await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}

export function createUsernameLoginHandler(
  deps: UsernameLoginDependencies,
  options: UsernameLoginOptions = {},
) {
  const minFailureMs = Math.max(0, options.minFailureMs ?? 0);

  return async (req: Request): Promise<Response> => {
    const cors = buildCorsHeaders(req, {
      methods: 'POST, OPTIONS',
      noStore: true,
      ...(options.allowedOrigins !== undefined ? { allowedOrigins: options.allowedOrigins } : {}),
    });
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') return json({ error: 'Chỉ hỗ trợ phương thức POST.' }, 405);
    const startedAt = Date.now();
    try {
      const text = await req.text();
      if (text.length > 4096) return json({ error: 'Yêu cầu quá dài.' }, 413);
      let body: Record<string, unknown>;
      try { body = JSON.parse(text); } catch { return json({ error: INVALID }, 400); }
      if (!body || !isValidUsername(body.username) || typeof body.password !== 'string' || !body.password || body.password.length > 1024) {
        return json({ error: INVALID }, 400);
      }
      const username = normalizeUsername(body.username);
      const clientIp = extractClientIp(req);
      if (!await deps.consumeAttempt(username, clientIp)) {
        return json({ error: 'Đăng nhập quá nhiều lần. Vui lòng thử lại sau 5 phút.' }, 429);
      }
      const email = await deps.resolveEmail(username);
      const session = await deps.authenticate(email ?? `${username}@invalid.local`, body.password);
      if (!email || !session) {
        await waitRemaining(startedAt, minFailureMs);
        return json({ error: INVALID }, 401);
      }
      return json({ session });
    } catch (err) {
      console.error('[username-login] internal error:', err);
      return json({ error: 'Không kết nối được dịch vụ đăng nhập. Vui lòng thử lại.' }, 503);
    }
  };
}
