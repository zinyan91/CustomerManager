import { supabase } from '../supabase';

export async function readTemplate(id: string, format: 'pdf' | 'docx' | 'json') {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) throw Error('Bạn cần đăng nhập.');
  const response = await fetch('/appraisal/' + id + '.' + format, {
    headers: { authorization: 'Bearer ' + data.session.access_token, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
  });
  if (!response.ok) {
    const message = await response.text();
    throw Error(response.headers.get('content-type')?.includes('json') ? JSON.parse(message).message : message || response.statusText);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes[0] !== ({ pdf: 37, docx: 80, json: 123 }[format])) throw Error('Không đọc được biểu mẫu ' + id);
  return bytes;
}
