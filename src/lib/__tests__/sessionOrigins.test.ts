import { afterEach, expect, it, vi } from 'vitest';
import { crmOrigin, sessionClients, sessionKey } from '../sessionOrigins';
import { sharedAuthOptions } from '../sharedSession';

afterEach(() => vi.unstubAllGlobals());

it('chỉ chia sẻ phiên CRM cho bốn ứng dụng HTTPS', () => {
  expect(crmOrigin).toBe('https://crm.felixhome.tech');
  expect(sessionClients).toEqual(new Set([
    'https://office.felixhome.tech', 'https://docs.felixhome.tech',
    'https://reports.felixhome.tech', 'https://tracuu.felixhome.tech',
  ]));
  expect(sharedAuthOptions()).toEqual({});
});

it.each(['felix-auth-v1', 'felix-auth-v2'])('chỉ cho cửa sổ cha hợp lệ dùng phiên %s', async version => {
  vi.resetModules();
  const listeners = new Map();
  const host = {};
  const storage = new Map();
  vi.stubGlobal('location', { origin: crmOrigin });
  vi.stubGlobal('window', { addEventListener: (name: string, fn: unknown) => listeners.set(name, fn) });
  vi.stubGlobal('parent', host);
  vi.stubGlobal('top', host);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  await import('../sessionBridge');
  const port = { postMessage: vi.fn(), onmessage: null as null | ((e: unknown) => void) };
  const connect = (origin: string, source = host, data = version) =>
    listeners.get('message')({ origin, source, data, ports: [port] });
  connect('https://office.felixhome.tech.example.org');
  connect('https://office.felixhome.tech', {});
  connect('https://tracuu.felixhome.tech', host, 'unknown');
  expect(port.onmessage).toBeNull();
  connect('https://tracuu.felixhome.tech');
  const send = (action: string) => port.onmessage!({ data: { id: 1, action, value: 'session' } });
  send('set');
  expect(storage.get(sessionKey)).toBe('session');
  send('get');
  expect(port.postMessage).toHaveBeenLastCalledWith({ id: 1, value: 'session' });
  send('remove');
  send('get');
  expect(port.postMessage).toHaveBeenLastCalledWith({ id: 1, value: null });
  listeners.get('storage')({ key: sessionKey });
  expect(port.postMessage).toHaveBeenLastCalledWith({ changed: true });
});
