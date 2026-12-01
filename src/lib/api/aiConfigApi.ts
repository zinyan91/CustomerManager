import { supabase } from '../supabase';

const FUNCTION_NAME = 'gemini-proxy';

const MSG_NOT_DEPLOYED =
  'Chưa triển khai Edge Function "gemini-proxy" trên Supabase nên chưa cấu hình được khóa Gemini.';

interface InvokeError {
  message?: string;
  context?: { status?: number; json?: () => Promise<unknown> };
}

async function describeInvokeError(error: InvokeError): Promise<string> {
  const status = error.context?.status;
  if (status === 404) return MSG_NOT_DEPLOYED;
  try {
    const body = (await error.context?.json?.()) as { error?: string } | undefined;
    if (body?.error) return body.error;
  } catch {
    // Phản hồi không phải JSON: dùng thông điệp chung bên dưới
  }
  if (status === 401) return 'Phiên đăng nhập hết hạn. Hãy đăng nhập lại.';
  if (status === 403) return 'Chỉ Master Admin được cấu hình khóa Gemini.';
  return `Không gọi được máy chủ cấu hình AI: ${error.message ?? 'lỗi không rõ'}`;
}

async function call(body: Record<string, unknown>): Promise<{ activated: boolean }> {
  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, { body });
  if (error) throw new Error(await describeInvokeError(error as InvokeError));
  const res = data as { ok?: boolean; error?: string; activated?: unknown } | null;
  if (!res?.ok) throw new Error(res?.error ?? 'Máy chủ trả về phản hồi không hợp lệ.');
  if (typeof res.activated !== 'boolean') {
    throw new Error('Máy chủ trả về trạng thái kích hoạt không hợp lệ.');
  }
  return { activated: res.activated };
}

export const getAiActivationStatus = () => call({ action: 'status' });

export const activateAiKey = (key: string) => call({ action: 'activate', key });
