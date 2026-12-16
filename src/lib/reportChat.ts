export interface RoomMessage {
  id: number;
  sender_id: string;
  sender_name: string;
  sender_role: 'master_admin' | 'user_admin';
  body: string;
  created_at: string;
  reply_to: number | null;
  reply_name: string | null;
  reply_text: string | null;
}

export const roomPageSize = 50;
export const messageLimit = 4000;

export function mergeMessages(current: RoomMessage[], incoming: RoomMessage[]) {
  if (!incoming.length) return current;
  const entries = new Map(current.map(row => [row.id, row]));
  for (const row of incoming) entries.set(row.id, row);
  return Array.from(entries.values()).sort((a, b) => a.id - b.id);
}

const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' });
const time = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', timeStyle: 'short', hour12: false });
export const roomDate = (iso: string) => date.format(new Date(iso));
export const roomTime = (iso: string) => time.format(new Date(iso));
