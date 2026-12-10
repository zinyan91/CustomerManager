import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { canUseAntigravity, validateProxyTarget } from './rules.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const fail = (error: string, status = 200) => json({ ok: false, error }, status);

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail('Chỉ hỗ trợ phương thức POST.', 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) return fail('Edge Function chưa có cấu hình Supabase.', 500);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const reqUrl = new URL(req.url);
  const modelParam = reqUrl.searchParams.get('model');
  const methodParam = reqUrl.searchParams.get('method');
  const isProxyRequest = modelParam !== null || methodParam !== null;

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
      try {
        const reply = await fetch(bridgeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bridgeToken}`, 'X-Antigravity-Method': target.method },
          body: req.body,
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
          headers: { ...CORS, 'Content-Type': contentType, 'Cache-Control': 'no-cache' },
        });
      } catch {
        return json({ error: { message: 'Không kết nối được với Antigravity trên máy A.' } }, 422);
      }
    }

    const body = await req.json().catch(() => null);
    if (body?.action === 'chat-provider') return json({ ok: true, provider: usesAntigravity ? 'antigravity' : 'disabled', shared: antigravityForAll });
    return fail('Hành động không hợp lệ.', 400);
  } catch (err) {
    if (isProxyRequest) {
      return json(
        { error: { code: 'PROXY_ERROR', message: `Lỗi máy chủ AI: ${err instanceof Error ? err.message : String(err)}` } },
        500,
      );
    }
    return fail(`Lỗi máy chủ: ${err instanceof Error ? err.message : String(err)}`, 500);
  }
});
