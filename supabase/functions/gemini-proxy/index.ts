import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import {
  MAX_PROXY_BODY_BYTES,
  canUseAntigravity,
  checkContentLength,
  checkGeminiCaller,
  isUserBanned,
  readBodyWithLimit,
  validateProxyTarget,
} from './rules.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req: Request) => {
  const cors = buildCorsHeaders(req, { methods: 'POST, OPTIONS' });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  const fail = (error: string, status = 200) => json({ ok: false, error }, status);

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('Chỉ hỗ trợ phương thức POST.', 405);

  const reqUrl = new URL(req.url);
  const modelParam = reqUrl.searchParams.get('model');
  const methodParam = reqUrl.searchParams.get('method');
  const isProxyRequest = modelParam !== null || methodParam !== null;

  const lengthCheck = checkContentLength(req.headers.get('Content-Length'), MAX_PROXY_BODY_BYTES);
  if (!lengthCheck.ok) {
    if (isProxyRequest) {
      return json({ error: { code: lengthCheck.code, message: lengthCheck.message } }, lengthCheck.status);
    }
    return fail(lengthCheck.message, lengthCheck.status);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) return fail('Edge Function chưa có cấu hình Supabase.', 500);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    const { data: auth, error: authErr } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null }, error: new Error('Missing JWT') };
    if (authErr || !auth.user) {
      if (isProxyRequest) {
        return json(
          { error: { code: 'AUTH_REQUIRED', message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.' } },
          401,
        );
      }
      return fail('Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.', 401);
    }

    const bannedUntil = (auth.user as { banned_until?: string | null }).banned_until;
    if (isUserBanned(bannedUntil)) {
      if (isProxyRequest) {
        return json({ error: { code: 'ACCOUNT_BANNED', message: 'Tài khoản đã bị khóa.' } }, 403);
      }
      return fail('Tài khoản đã bị khóa.', 403);
    }

    const { data: roleRow, error: roleErr } = await admin
      .from('UserRoles')
      .select('Role')
      .eq('UserId', auth.user.id)
      .maybeSingle();
    if (roleErr) {
      console.error('[gemini-proxy] role lookup failed:', roleErr);
      const message = 'Không đọc được vai trò người dùng. Vui lòng thử lại.';
      if (isProxyRequest) {
        return json({ error: { code: 'ROLE_CHECK_FAILED', message } }, 500);
      }
      return fail(message, 500);
    }

    const callerAccess = checkGeminiCaller({ bannedUntil, role: roleRow?.Role });
    if (!callerAccess.allowed) {
      if (isProxyRequest) {
        return json({ error: { code: callerAccess.code, message: callerAccess.message } }, callerAccess.status);
      }
      return fail(callerAccess.message, callerAccess.status);
    }

    const antigravityOwnerId = Deno.env.get('ANTIGRAVITY_OWNER_USER_ID')?.trim();
    const antigravityForAll = Deno.env.get('ANTIGRAVITY_ALL_USERS') === 'true';
    const usesAntigravity = canUseAntigravity(auth.user.id, antigravityOwnerId, antigravityForAll);
    if (isProxyRequest) {
      const target = validateProxyTarget(modelParam, methodParam);
      if (!target.ok) {
        return json({ error: { code: 'INVALID_TARGET', message: target.error } }, 400);
      }

      if (!usesAntigravity) {
        return json({ error: { code: 'AI_ACCESS_DENIED', message: 'Tài khoản chưa được cấp quyền dùng Antigravity.' } }, 403);
      }
      const bridgeUrl = Deno.env.get('ANTIGRAVITY_BRIDGE_URL');
      const bridgeToken = Deno.env.get('ANTIGRAVITY_BRIDGE_TOKEN');
      if (!bridgeUrl || !bridgeToken) {
        return json({ error: { code: 'AI_NOT_CONFIGURED', message: 'Chưa cấu hình kết nối Antigravity trên máy A.' } }, 428);
      }

      const bodyResult = await readBodyWithLimit(req, MAX_PROXY_BODY_BYTES);
      if (!bodyResult.ok) {
        return json({ error: { code: bodyResult.code, message: bodyResult.message } }, bodyResult.status);
      }

      try {
        const reply = await fetch(bridgeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bridgeToken}`, 'X-Antigravity-Method': target.method },
          body: bodyResult.body,
          redirect: 'error',
          signal: AbortSignal.any([req.signal, AbortSignal.timeout(70_000)]),
        });
        const contentType = reply.headers.get('Content-Type') ?? '';
        if (!contentType.startsWith('application/json') && !contentType.startsWith('text/event-stream')) {
          await reply.body?.cancel();
          throw new Error('Máy A trả về sai định dạng.');
        }
        return new Response(reply.body, {
          status: reply.ok ? 200 : 422,
          headers: { ...cors, 'Content-Type': contentType, 'Cache-Control': 'no-cache' },
        });
      } catch (bridgeErr) {
        console.error('[gemini-proxy] bridge call failed:', bridgeErr);
        return json({ error: { message: 'Không kết nối được với Antigravity trên máy A.' } }, 422);
      }
    }

    const bodyResult = await readBodyWithLimit(req, MAX_PROXY_BODY_BYTES);
    if (!bodyResult.ok) return fail(bodyResult.message, bodyResult.status);
    let body: { action?: unknown } | null = null;
    try {
      body = JSON.parse(new TextDecoder().decode(bodyResult.body)) as { action?: unknown };
    } catch {
      body = null;
    }
    if (body?.action === 'chat-provider') return json({ ok: true, provider: usesAntigravity ? 'antigravity' : 'disabled', shared: antigravityForAll });
    return fail('Hành động không hợp lệ.', 400);
  } catch (err) {
    console.error('[gemini-proxy] unhandled error:', err);
    if (isProxyRequest) {
      return json(
        { error: { code: 'PROXY_ERROR', message: 'Lỗi máy chủ AI. Vui lòng thử lại sau.' } },
        500,
      );
    }
    return fail('Lỗi máy chủ. Vui lòng thử lại sau.', 500);
  }
});
