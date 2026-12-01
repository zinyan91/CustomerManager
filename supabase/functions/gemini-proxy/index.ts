// Edge Function gemini-proxy: chuyển tiếp yêu cầu Gemini qua máy chủ để không lộ khóa API ở trình duyệt,
// đồng thời cung cấp cổng kiểm tra trạng thái kích hoạt và đổi khóa cho Master Admin.
// Khóa lưu một chiều trong bảng public."SystemSecrets" (đọc/ghi bằng service_role).
//
// Triển khai: supabase functions deploy gemini-proxy   (verify_jwt phải BẬT, là mặc định)

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import {
  GEMINI_KEY_SECRET_NAME,
  buildUpstreamGeminiUrl,
  canConfigureAiKey,
  isKeyFresh,
  validateGeminiKeyInput,
  validateProxyTarget,
} from './rules.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Expose-Headers': 'X-Gemini-Upstream',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const fail = (error: string, status = 200) => json({ ok: false, error }, status);

const KEY_CACHE_TTL_MS = 60_000;
let cachedKey: { value: string; fetchedAt: number } | null = null;

type Admin = ReturnType<typeof createClient>;

async function readGeminiKey(admin: Admin, bypassCache: boolean): Promise<string> {
  const now = Date.now();
  if (!bypassCache && cachedKey && isKeyFresh(cachedKey.fetchedAt, now, KEY_CACHE_TTL_MS)) {
    return cachedKey.value;
  }

  const { data, error } = await admin
    .from('SystemSecrets')
    .select('Value')
    .eq('Key', GEMINI_KEY_SECRET_NAME)
    .maybeSingle();

  if (error) {
    throw new Error(`Không đọc được khóa Gemini từ máy chủ: ${error.message}`);
  }

  const dbKey = typeof data?.Value === 'string' ? data.Value.trim() : '';
  const resolved = dbKey || (Deno.env.get('GEMINI_API_KEY')?.trim() ?? '');

  // Chỉ cache khóa khác rỗng để mọi isolate nhận ngay khóa mới sau lần kích hoạt đầu tiên.
  if (resolved) {
    cachedKey = { value: resolved, fetchedAt: now };
  } else {
    cachedKey = null;
  }
  return resolved;
}

async function verifyKeyWithGoogle(key: string): Promise<{ ok: true } | { ok: false; error: string }> {
  let res: Response;
  try {
    res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
      method: 'GET',
      headers: { 'x-goog-api-key': key },
      signal: AbortSignal.timeout(15_000),
    });
    await res.body?.cancel().catch(() => {});
  } catch {
    return { ok: false, error: 'Không kết nối được tới máy chủ Gemini để kiểm tra khóa. Thử lại sau.' };
  }

  if (res.status === 400 || res.status === 401 || res.status === 403) {
    return { ok: false, error: 'Khóa Gemini không hợp lệ hoặc đã bị thu hồi.' };
  }
  if (!res.ok) {
    return { ok: false, error: `Không kiểm tra được khóa với máy chủ Gemini (HTTP ${res.status}). Thử lại sau.` };
  }
  return { ok: true };
}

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

    if (isProxyRequest) {
      const target = validateProxyTarget(modelParam, methodParam);
      if (!target.ok) {
        return json({ error: { code: 'INVALID_TARGET', message: target.error } }, 400);
      }

      const apiKey = await readGeminiKey(admin, false);
      if (!apiKey) {
        return json(
          {
            error: {
              code: 'GEMINI_NOT_CONFIGURED',
              message: 'Chưa kích hoạt khóa Gemini nên AI chưa trả lời được. Master Admin vào Quản trị → Trợ lý AI để nhập khóa.',
            },
          },
          428,
        );
      }

      const upstream = await fetch(buildUpstreamGeminiUrl(target.model, target.method), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: req.body,
        signal: req.signal,
      });

      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          ...CORS,
          'X-Gemini-Upstream': '1',
          'Content-Type':
            upstream.headers.get('Content-Type') ??
            (target.method === 'streamGenerateContent' ? 'text/event-stream; charset=utf-8' : 'application/json'),
          'Cache-Control': 'no-cache',
        },
      });
    }

    const { data: roleRow, error: roleErr } = await admin
      .from('UserRoles')
      .select('Role')
      .eq('UserId', auth.user.id)
      .maybeSingle();
    if (roleErr) return fail(`Không đọc được vai trò của bạn: ${roleErr.message}`, 500);
    if (!canConfigureAiKey(roleRow?.Role)) return fail('Chỉ Master Admin được cấu hình khóa Gemini.', 403);

    const body = await req.json().catch(() => null);
    if (!body || typeof body.action !== 'string') return fail('Yêu cầu không hợp lệ.', 400);

    if (body.action === 'status') {
      const key = await readGeminiKey(admin, true);
      return json({ ok: true, activated: Boolean(key) });
    }

    if (body.action === 'activate') {
      const validated = validateGeminiKeyInput(body.key);
      if (!validated.ok) return fail(validated.error);

      const verification = await verifyKeyWithGoogle(validated.key);
      if (!verification.ok) return fail(verification.error);

      const { error: upsertErr } = await admin.from('SystemSecrets').upsert(
        {
          Key: GEMINI_KEY_SECRET_NAME,
          Value: validated.key,
          UpdatedAt: new Date().toISOString(),
          UpdatedBy: auth.user.id,
        },
        { onConflict: 'Key' },
      );
      if (upsertErr) return fail(`Không lưu được khóa Gemini: ${upsertErr.message}`, 500);

      cachedKey = { value: validated.key, fetchedAt: Date.now() };
      return json({ ok: true, activated: true });
    }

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
