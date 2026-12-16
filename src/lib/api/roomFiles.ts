import { supabase } from '../supabase';
import type { RoomMessage } from '../reportChat';

async function chatRequest(path: string, init: RequestInit) {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error('Bạn cần đăng nhập.');
  const res = await fetch('/api/chat-files' + path, {
    ...init,
    headers: { Authorization: 'Bearer ' + data.session.access_token, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
  });
  if (!res.ok) {
    const message = await res.text();
    if (res.headers.get('content-type')?.includes('application/json')) throw new Error(JSON.parse(message).message);
    throw new Error(message || res.statusText);
  }
  return res;
}

export async function uploadRoomFile(file: File, body: string, replyTo: number | null): Promise<RoomMessage> {
  const form = new FormData();
  form.append('file', file);
  form.append('body', body);
  if (replyTo) form.append('reply_to', String(replyTo));
  return (await chatRequest('', { method: 'POST', body: form })).json();
}

export async function getRoomFile(row: Pick<RoomMessage, 'id' | 'file_name' | 'file_type'>, signal?: AbortSignal) {
  const blob = await (await chatRequest('/' + row.id, { signal })).blob();
  return new File([blob], row.file_name!, { type: row.file_type || 'application/octet-stream' });
}

export async function recallRoomMessage(id: number) {
  await chatRequest('/' + id, { method: 'DELETE' });
}

export async function hideRoomMessage(id: number) {
  const { error } = await supabase.from('report_hidden_messages').insert({ message_id: id });
  if (error && error.code !== '23505') throw new Error(error.message);
}
