import { randomUUID, timingSafeEqual } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createQueue } from './antigravity-queue.mjs';
import { askAntigravity } from './antigravity-acp.mjs';

const secret = Buffer.from(process.env.ANTIGRAVITY_BRIDGE_TOKEN ?? '');
if (secret.length < 32) throw new Error('Chưa cấu hình biến môi trường ANTIGRAVITY_BRIDGE_TOKEN');
const executable = process.env.ANTIGRAVITY_EXECUTABLE ?? join(process.env.LOCALAPPDATA, 'agy', 'bin', 'agy.exe');
const model = process.env.ANTIGRAVITY_MODEL ?? 'gemini-4-hydrogen-low';
const logDirectory = join(process.env.LOCALAPPDATA, 'QuanLyCodex', 'CustomerManagerBridge');
const cwd = join(logDirectory, 'workspace');
await mkdir(logDirectory, { recursive: true });
const logPath = join(logDirectory, 'bridge.log');

function log(event, fields = {}) {
  const line = JSON.stringify({ at: new Date().toISOString(), event, ...fields });
  void appendFile(logPath, `${line}\n`).catch((cause) => console.error('Bridge log:', cause.code));
}
const cliEnv = { ...process.env };
delete cliEnv.GEMINI_API_KEY;
delete cliEnv.GOOGLE_API_KEY;
delete cliEnv.ANTIGRAVITY_BRIDGE_TOKEN;
if (process.env.ANTIGRAVITY_PROFILE_HOME) {
  cliEnv.USERPROFILE = process.env.ANTIGRAVITY_PROFILE_HOME;
  cliEnv.AGY_CLI_FORCE_FILE_TOKEN_STORAGE = '1';
  delete cliEnv.GEMINI_HOME;
}

const maxBytes = 14 * 1024 * 1024;
async function readPayload(req) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw new Error('Yêu cầu Antigravity vượt giới hạn 14 MB.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function preparePrompt(payload) {
  const tools = (payload.tools ?? []).flatMap((group) => group.functionDeclarations ?? []);
  const system = payload.system_instruction?.parts?.map((part) => part.text).join('\n') ?? '';
  const conversation = payload.contents.slice(-8);
  const latestFileTurn = conversation.findLastIndex(({ parts }) => parts.some((part) => part.inline_data));
  const attachments = [];
  const history = conversation.map(({ role, parts }, index) => ({ role, parts: parts.map((part) => {
    const file = part.inline_data;
    if (!file) return part;
    if (index !== latestFileTurn) return { text: '[Tệp đính kèm từ lượt cũ]' };
    if (file.mime_type.startsWith('image/')) {
      attachments.push({ type: 'image', data: file.data, mimeType: file.mime_type });
    } else if (file.mime_type === 'application/pdf') {
      attachments.push({ type: 'resource', resource: { uri: `file:///attachment-${attachments.length + 1}.pdf`, mimeType: file.mime_type, blob: file.data } });
    } else {
      throw new Error('Antigravity chỉ nhận ảnh và PDF dưới dạng tệp nhị phân.');
    }
    return { text: `[Tệp đính kèm ${attachments.length}]` };
  }) }));
  const instruction = payload.generationConfig?.responseMimeType === 'application/json'
    ? 'Chỉ trả về JSON hợp lệ theo định dạng yêu cầu, không bọc trong Markdown.'
    : tools.length
    ? 'Khi cần gọi công cụ CustomerManager, trả về duy nhất JSON dạng {"functionCalls":[{"name":"...","args":{}}]}. Nếu đã đủ dữ liệu, trả lời trực tiếp bằng văn bản.'
    : 'Trả lời trực tiếp bằng văn bản.';
  const text = `${system}\n\n${instruction}\nBạn là Trợ lý Felix trong CustomerManager. Dùng các lượt trước làm ngữ cảnh và trả lời yêu cầu cuối cùng của người dùng. Chỉ sử dụng hội thoại, tệp đính kèm và công cụ CustomerManager được liệt kê. Không dùng công cụ của Antigravity.\n${JSON.stringify({ tools, history })}`;
  return { prompt: [{ type: 'text', text }, ...attachments], tools };
}

function modelParts(text, tools) {
  if (!tools.length) return [{ text }];
  const candidate = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
  let calls;
  try { calls = JSON.parse(candidate)?.functionCalls; } catch { return [{ text }]; }
  if (!Array.isArray(calls) || !calls.length) return [{ text }];
  if (calls.length > 5 || !calls.every((call) => call && tools.some(({ name }) => name === call.name)
    && call.args && typeof call.args === 'object' && !Array.isArray(call.args))) {
    throw new Error('Antigravity yêu cầu công cụ CustomerManager không hợp lệ.');
  }
  return calls.map(({ name, args }) => ({ functionCall: { name, args } }));
}

function error(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: { message } }));
}

function candidate(parts) {
  return { candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] };
}

const acquire = createQueue(2, 6);
createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/chat') return error(res, 404, 'Không tìm thấy đường dẫn.');
  const supplied = Buffer.from((req.headers.authorization ?? '').replace(/^Bearer /, ''));
  if (supplied.length !== secret.length || !timingSafeEqual(secret, supplied)) {
    return error(res, 401, 'Yêu cầu không được xác thực.');
  }
  const id = randomUUID();
  const started = Date.now();
  log('received', { id, model });
  res.once('finish', () => log('finished', { id, status: res.statusCode, ms: Date.now() - started }));
  res.once('close', () => {
    if (!res.writableFinished) log('disconnected', { id, ms: Date.now() - started });
  });
  const disconnected = new AbortController();
  res.on('close', () => disconnected.abort());
  const signal = AbortSignal.any([AbortSignal.timeout(65_000), disconnected.signal]);
  const release = await acquire(signal);
  if (!release) {
    if (!res.destroyed) error(res, 429, 'Antigravity đang xử lý các yêu cầu khác. Hãy thử lại sau ít giây.');
    return;
  }
  try {
    let input;
    try { input = preparePrompt(await readPayload(req)); }
    catch (cause) { return error(res, 400, cause.message); }
    const stream = req.headers['x-antigravity-method'] !== 'generateContent';
    const emit = (parts) => {
      if (res.destroyed) return;
      if (!res.headersSent) res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
      res.write(`data: ${JSON.stringify(candidate(parts))}\n\n`);
    };
    let prefix = '';
    let streamingText = false;
    const onText = stream ? (chunk) => {
      if (streamingText) return emit([{ text: chunk }]);
      prefix += chunk;
      const first = prefix.trimStart()[0];
      if (!first || (input.tools.length && (first === '{' || first === '`'))) return;
      streamingText = true;
      emit([{ text: prefix }]);
      prefix = '';
    } : undefined;
    await mkdir(cwd, { recursive: true });
    const text = await askAntigravity({ executable, cwd, env: cliEnv, prompt: input.prompt, signal, model, onText });
    if (!stream) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify(candidate([{ text }])));
    } else {
      if (!streamingText) emit(modelParts(text, input.tools));
      res.end('data: [DONE]\n\n');
    }
  } catch (cause) {
    log('failed', { id, error: cause.name });
    if (!res.destroyed) {
      if (res.headersSent) res.end('data: {"error":{"message":"Antigravity bị gián đoạn."}}\n\n');
      else error(res, 502, 'Antigravity trên máy A chưa trả lời được.');
    }
  } finally {
    release();
  }
}).listen(Number(process.env.ANTIGRAVITY_BRIDGE_PORT ?? 8789), '127.0.0.1', () => log('started', { model }));
