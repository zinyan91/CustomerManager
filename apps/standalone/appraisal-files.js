const fail = (message, status) => Response.json({ message }, { status });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const template = /^\/appraisal\/BM(?:0[6-9]|11|22|23)\.(?:docx|json)$/;
    const preview = /^\/appraisal\/BM(?:0[6-9]|11|22|23|(?:0[679]|11)-solo)(?:-(?:unicode|arial|times))?\.pdf$/;
    if (request.method !== 'GET' || !(template.test(url.pathname) || preview.test(url.pathname))) {
      return fail('Không tìm thấy biểu mẫu.', 404);
    }
    const authorization = request.headers.get('authorization');
    const apikey = request.headers.get('apikey');
    if (!authorization?.startsWith('Bearer ') || !apikey) return fail('Bạn cần đăng nhập.', 401);
    if (!env.SUPABASE_URL?.trim()) return fail('Chưa cấu hình biến môi trường SUPABASE_URL', 503);
    const rpc = env.SUPABASE_URL.trim().replace(/\/+$/, '') + '/rest/v1/rpc/';
    const allowed = async (name, args) => {
      const response = await fetch(rpc + name, {
        method: 'POST', headers: { authorization, apikey, 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
      });
      const data = await response.json();
      if (!response.ok) throw fail(data.message, response.status);
      return data === true;
    };
    try {
      const rights = await Promise.all([
        allowed('has_module', { m: 'credit' }),
        allowed('can_use_workspace_feature', { feature: 'templates' }),
      ]);
      if (!rights.every(Boolean)) return fail('Bạn chưa được cấp quyền sử dụng biểu mẫu.', 403);
      const file = await env.ASSETS.fetch(new Request(url));
      if (!file.ok || file.headers.get('content-type')?.includes('text/html')) return fail('Không tìm thấy biểu mẫu.', 404);
      return new Response(file.body, { headers: {
        'Content-Type': file.headers.get('content-type') || 'application/octet-stream',
        'Cache-Control': 'private, no-store',
      } });
    } catch (error) {
      return error instanceof Response ? error : fail('Không thể kiểm tra quyền truy cập.', 502);
    }
  },
};
