import { createClient } from '@supabase/supabase-js';
import { wrapFetchWithHealthTracking } from './apiHealth';
import { sharedAuthOptions } from './sharedSession';
import { createSessionRead } from './sessionRead';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Thiếu cấu hình Supabase. Vui lòng khai báo VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong file .env (xem .env.example).'
  );
}

const sessionRead: ReturnType<typeof createSessionRead> = createSessionRead(supabaseUrl, supabaseAnonKey, async () => {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}, fetch);

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: sharedAuthOptions(),
  global: { fetch: wrapFetchWithHealthTracking(sessionRead.request) },
});

export const observeSession = sessionRead.observe;
