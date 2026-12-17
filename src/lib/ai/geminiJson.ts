import { preparePdf } from './pdfAttachments';
import type { AiAttachment } from '../../types/ai';
import { describeGeminiFailure, FALLBACK_AI_MODELS, MSG_GEMINI_EMPTY, thinkingConfigFor } from './geminiClient';
import { classifyGeminiFailure, isGeminiTimeout, parseProxyErrorPayload, resolveGeminiProxyEndpoint } from './geminiProxyClient';

const DEFAULT_TIMEOUT_MS = 90_000;
const UNAVAILABLE_RETRY_DELAY_MS = 1500;
const FALLBACK_WAIT_MS = 30_000;
const TIMEOUT_MESSAGE = 'Yêu cầu đọc tệp quá hạn chờ. Hãy thử lại với tệp nhỏ hơn hoặc ít trang hơn.';

interface JsonRequest {
  attachment: AiAttachment;
  prompt: string;
  model: string;
  /** Mở đầu thông báo lỗi khi mọi mô hình đều hỏng, vd "Không đọc được văn bản bằng AI". */
  errorPrefix: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

class FatalProxyError extends Error {}

const waiting: Array<() => void> = [];
let active = 0;

export async function generateJsonFromAttachment(request: JsonRequest): Promise<string> {
  if (active >= 2) await new Promise<void>(resolve => waiting.push(resolve));
  else active++;
  try {
    return await readAttachment(request);
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

/**
 * Gửi một tệp (PDF hoặc ảnh) kèm câu lệnh cho Gemini qua Edge Function proxy và lấy về chuỗi JSON thô.
 * Thử lần lượt các mô hình dự phòng; dừng ngay và ném lỗi tiếng Việt khi thiếu cấu hình kết nối hoặc lỗi phiên đăng nhập.
 */
async function readAttachment({
  attachment,
  prompt,
  model,
  errorPrefix,
  fetchFn = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: JsonRequest): Promise<string> {
  const files = await preparePdf(attachment, '');
  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          ...files.map(file => file.textData
            ? { text: `Nội dung tệp "${file.name}":\n${file.textData}` }
            : { inline_data: { mime_type: file.mimeType, data: file.base64Data } }),
        ],
      },
    ],
    generationConfig: { temperature: 0, responseMimeType: 'application/json' },
  };

  let lastError = 'AI không phản hồi.';
  const deadline = Date.now() + timeoutMs + FALLBACK_WAIT_MS;
  const candidates = Array.from(new Set([model, ...FALLBACK_AI_MODELS]));
  let unavailableModel: string | undefined;
  for (let attempt = 0; attempt <= candidates.length; attempt += 1) {
    const retry = attempt === candidates.length;
    const candidate = retry ? unavailableModel : candidates[attempt];
    if (!candidate) break;
    if (deadline - Date.now() <= (retry ? UNAVAILABLE_RETRY_DELAY_MS : 0)) break;
    if (retry) await new Promise<void>(resolve => setTimeout(resolve, UNAVAILABLE_RETRY_DELAY_MS));
    try {
      const endpoint = await resolveGeminiProxyEndpoint(candidate, 'generateContent').catch((err) => {
        throw new FatalProxyError(err instanceof Error ? err.message : 'Phiên đăng nhập không hợp lệ.');
      });

      const thinkingConfig = thinkingConfigFor(candidate);
      const body = JSON.stringify(thinkingConfig ? {
        ...payload, generationConfig: { ...payload.generationConfig, thinkingConfig },
      } : payload);
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      const res = await fetchFn(endpoint.url, {
        method: 'POST',
        headers: endpoint.headers,
        body,
        signal: AbortSignal.timeout(Math.min(remaining, timeoutMs)),
      });

      if (!res.ok) {
        const rawText = await res.text();
        const { code: errorCode, message: detail } = parseProxyErrorPayload(rawText);
        const { notConfigured, authRequired, proxyMissing, modelGone, transient } = classifyGeminiFailure(res, errorCode);
        if (notConfigured) {
          throw new FatalProxyError(
            'Chưa cấu hình kết nối Antigravity trên máy A.',
          );
        }
        if (authRequired) {
          throw new FatalProxyError('Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.');
        }
        if (proxyMissing) {
          throw new FatalProxyError('Chưa triển khai Edge Function "gemini-proxy" trên Supabase.');
        }
        if (res.status === 503) {
          unavailableModel ??= candidate;
          lastError = 'Dịch vụ AI tạm thời không sẵn sàng (503). Hãy thử quét lại sau ít phút.';
        } else if (!modelGone || lastError === 'AI không phản hồi.') {
          lastError = describeGeminiFailure(res.status, detail);
        }
        if (!modelGone && !transient) throw new FatalProxyError(`${errorPrefix}: ${lastError}`);
        continue;
      }

      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts
        ?.filter((part: { thought?: boolean }) => !part.thought)
        .map((part: { text?: string }) => part.text ?? '').join('') ?? '';
      if (text.trim()) return text;
      lastError = MSG_GEMINI_EMPTY;
    } catch (err) {
      if (err instanceof FatalProxyError) {
        throw new Error(err.message);
      }
      lastError = isGeminiTimeout(err) ? TIMEOUT_MESSAGE : 'Kết nối tới Antigravity bị gián đoạn. Hãy thử lại.';
    }
  }
  throw new Error(`${errorPrefix}: ${lastError}`);
}
