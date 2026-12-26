import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { createUsernameLoginHandler } from './handler.ts';

const url = Deno.env.get('SUPABASE_URL');
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!url) throw new Error('Chưa cấu hình biến môi trường SUPABASE_URL');
if (!key) throw new Error('Chưa cấu hình biến môi trường SUPABASE_SERVICE_ROLE_KEY');
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const DUMMY_USER_ID = '00000000-0000-4000-8000-000000000000';

Deno.serve(createUsernameLoginHandler({
  async consumeAttempt(username, clientIp) {
    const { data, error } = await admin.rpc('consume_username_login_attempt', {
      p_username: username,
      p_client_ip: clientIp,
    });
    if (error) throw error;
    return data === true;
  },
  async resolveEmail(username) {
    const { data, error } = await admin.from('UserRoles').select('UserId').eq('Username', username).maybeSingle();
    if (error) throw error;
    const targetId = data?.UserId ?? DUMMY_USER_ID;
    const { data: account, error: accountError } = await admin.auth.admin.getUserById(targetId);
    if (!data) {
      if (accountError && accountError.status && accountError.status >= 500) throw accountError;
      return null;
    }
    if (accountError) {
      if (accountError.status && accountError.status < 500) return null;
      throw accountError;
    }
    return account.user?.email ?? null;
  },
  async authenticate(email, password) {
    const auth = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await auth.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.status && error.status < 500) return null;
      throw error;
    }
    return data.session;
  },
}, { minFailureMs: 300 }));
