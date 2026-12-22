import { searchMarket } from './market-search.js';

const maxBytes = 25 * 1024 * 1024;
const failure = (message, status) => Response.json({ message }, { status });

async function handle(request, env) {
  const path = new URL(request.url).pathname.match(/^\/api\/chat-files(?:\/(\d+))?$/);
  const market = new URL(request.url).pathname === '/api/market-search';
  if (!path && !market) return failure('Không tìm thấy đường dẫn.', 404);
  if (market && request.method !== 'GET') return failure('Thao tác không hợp lệ.', 405);
  const authorization = request.headers.get('authorization');
  const apikey = request.headers.get('apikey');
  if (!authorization?.startsWith('Bearer ') || !apikey) return failure('Bạn cần đăng nhập.', 401);
  const bucket = env.CHAT_FILES;
  if (!env.SUPABASE_URL?.trim()) return failure('Chưa cấu hình biến môi trường SUPABASE_URL', 503);
  const database = env.SUPABASE_URL.trim().replace(/\/+$/, '') + '/rest/v1/';
  const query = async (route, data) => {
    const result = await fetch(database + route, {
      method: data ? 'POST' : 'GET',
      headers: { authorization, apikey, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: data ? JSON.stringify(data) : undefined,
    });
    const value = await result.json();
    if (!result.ok) throw failure(value.message || 'Không thể truy cập phòng chat.', result.status);
    return value;
  };
  const user = await query('rpc/report_chat_user', {});
  if (!user) return failure(market ? 'Bạn không có quyền xem báo cáo.' : 'Bạn không có quyền truy cập phòng chat.', 403);
  if (market) return searchMarket(request);

  const id = path[1];
  if (id && request.method === 'GET') {
    const [message] = await query('report_messages?select=file_key&id=eq.' + id + '&recalled_at=is.null');
    const file = message?.file_key && await bucket.get(message.file_key);
    if (!file) return failure('Tệp không còn khả dụng.', 404);
    return new Response(file.body, { headers: {
      'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment',
      'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store',
      'Content-Length': String(file.size),
    } });
  }
  if (id && request.method === 'DELETE') {
    const key = await query('rpc/recall_report_message', { message_id: id });
    if (key) await bucket.delete(key);
    return Response.json({ ok: true });
  }
  if (!id && request.method === 'POST') {
    const size = Number(request.headers.get('content-length'));
    if (!size || size > maxBytes + 65536) return failure('Tệp vượt quá 25 MB hoặc không có dữ liệu.', 413);
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File) || !file.size || file.size > maxBytes) return failure('Chọn tệp từ 1 byte đến 25 MB.', 400);
    const name = file.name.replace(/[\\/\p{Cc}]/gu, '_').slice(0, 255);
    const body = String(form.get('body') || '').trim() || name;
    const key = user + '/' + crypto.randomUUID();
    await bucket.put(key, await file.arrayBuffer());
    try {
      const [row] = await query('report_messages', {
        body, reply_to: form.get('reply_to') || null,
        file_key: key, file_name: name, file_size: file.size,
        file_type: file.type || 'application/octet-stream',
      });
      return Response.json(row);
    } catch (error) {
      if (error instanceof Response && error.status < 500) await bucket.delete(key);
      throw error;
    }
  }
  return failure('Thao tác không hợp lệ.', 405);
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (error) {
      if (error instanceof Response) return error;
      return failure(new URL(request.url).pathname === '/api/market-search'
        ? 'Không thể kết nối dịch vụ tra cứu thị trường.' : 'Không thể kết nối kho tệp nội bộ.', 502);
    }
  },
};
