import { supabase } from '../supabase';

const FUNCTION_NAME = 'gemini-proxy';

const MSG_NOT_DEPLOYED =
  'Chưa triển khai cầu nối Antigravity trên Supabase.';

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
  if (status === 403) return 'Tài khoản chưa được cấp quyền dùng Antigravity.';
  return `Không gọi được máy chủ cấu hình AI: ${error.message ?? 'lỗi không rõ'}`;
}

export type AiChatProvider = 'antigravity' | 'disabled';
export interface AiProviderStatus {
  provider: AiChatProvider;
  shared: boolean;
}

export async function getAiChatProvider(): Promise<AiProviderStatus> {
  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, { body: { action: 'chat-provider' } });
  if (error) throw new Error(await describeInvokeError(error as InvokeError));
  if (data?.provider === 'antigravity' || data?.provider === 'disabled') {
    return { provider: data.provider, shared: data.shared === true };
  }
  throw new Error('Máy chủ chưa trả về nguồn AI.');
}
