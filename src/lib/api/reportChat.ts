import { supabase } from '../supabase';
import { roomPageSize, type RoomMessage } from '../reportChat';

export async function reactRoomMessage(target_id: number, icon: string) {
  const { data, error } = await supabase.rpc('react_report_message', { target_id, icon });
  if (error) throw new Error(error.code === 'P0001' ? error.message : 'Không lưu được cảm xúc.');
  return data as Record<string, string>;
}

export async function fetchRoomPage(before?: number) {
  let query = supabase.from('report_messages').select('*').order('id', { ascending: false }).limit(roomPageSize);
  if (before !== undefined) query = query.lt('id', before);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as RoomMessage[];
}

export async function sendRoomMessage(body: string, replyTo: number | null) {
  const { data, error } = await supabase.from('report_messages')
    .insert({ body, reply_to: replyTo }).select().single();
  if (error) throw new Error(error.message);
  return data as RoomMessage;
}

export function watchRoom(notify: (message: RoomMessage) => void, sync: () => void, update?: (message: RoomMessage) => void) {
  const channel = supabase.channel('report-chat-' + crypto.randomUUID())
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'report_messages' },
      event => notify(event.new as RoomMessage))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'report_messages' },
      event => update?.(event.new as RoomMessage))
    .subscribe(status => { if (status === 'SUBSCRIBED') sync(); });
  return () => { void supabase.removeChannel(channel); };
}
