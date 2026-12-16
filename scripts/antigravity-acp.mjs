import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

export async function askAntigravity({ executable, cwd, env, prompt, signal, model, onText }) {
  const child = spawn(executable, ['acp', '--sandbox', '--include-default-customizations=false'], {
    cwd, env, signal, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'],
  });
  const lines = createInterface({ input: child.stdout });
  const pending = new Map();
  let nextId = 0;
  let response = '';
  const send = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  const fail = (error) => {
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
  };
  child.on('error', fail);
  child.stdin.on('error', fail);
  child.on('close', () => fail(new Error('Antigravity đã đóng kết nối.')));
  lines.on('line', (line) => {
    let message;
    try { message = JSON.parse(line); } catch { return; }
    if (message.method === 'session/update') {
      const update = message.params?.update;
      if (update?.sessionUpdate === 'agent_message_chunk' && update.content?.type === 'text') {
        response += update.content.text;
        onText?.(update.content.text);
      }
    } else if (message.method && message.id !== undefined) {
      send(message.method === 'session/request_permission'
        ? { id: message.id, result: { outcome: { outcome: 'cancelled' } } }
        : { id: message.id, error: { code: -32601, message: 'Unsupported client operation' } });
    } else if (pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });
  const request = (method, params) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    send({ id, method, params });
  });
  try {
    await request('initialize', { protocolVersion: 1, clientCapabilities: {} });
    const { sessionId, modes } = await request('session/new', { cwd, mcpServers: [] });
    if (!modes?.availableModes?.some(({ id }) => id === 'default')) {
      throw new Error('Antigravity không hỗ trợ chế độ mặc định.');
    }
    await request('session/set_mode', { sessionId, modeId: 'default' });
    if (model) await request('session/set_model', { sessionId, modelId: model });
    await request('session/prompt', { sessionId, prompt });
    if (!response.trim()) throw new Error('Antigravity không trả về nội dung.');
    return response;
  } finally {
    lines.close();
    child.kill();
  }
}
