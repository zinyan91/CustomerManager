import { crmOrigin, sessionClients, sessionKey } from './sessionOrigins';

export const sessionChanged = new EventTarget();

function connectStorage() {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.src = crmOrigin + '/src/session.html';
  const { port1, port2 } = new MessageChannel();
  let sequence = 0;
  const ready = new Promise<void>(resolve => {
    port1.onmessage = ({ data }) => {
      if (data.ready) resolve();
      if (data.changed) sessionChanged.dispatchEvent(new Event('change'));
    };
    frame.onload = () => frame.contentWindow?.postMessage(sessionKey, crmOrigin, [port2]);
    document.body.append(frame);
  });

  function request(action: string, value?: string) {
    const id = ++sequence;
    return new Promise<string | null>((resolve, reject) => {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
        reject(Error('Không kết nối được phiên đăng nhập CRM. Vui lòng tải lại trang.'));
      }, 10000);
      port1.addEventListener('message', ({ data }) => {
        if (data.id !== id) return;
        clearTimeout(timer);
        controller.abort();
        if (data.error) reject(Error(data.error));
        else resolve(data.value);
      }, { signal: controller.signal });
      void ready.then(() => {
        if (!controller.signal.aborted) port1.postMessage({ id, action, value });
      });
    });
  }
  return {
    getItem: (key: string) => key === sessionKey ? request('get') : localStorage.getItem(key),
    setItem: (key: string, value: string) => key === sessionKey ? request('set', value).then(() => undefined) : localStorage.setItem(key, value),
    removeItem: (key: string) => key === sessionKey ? request('remove').then(() => undefined) : localStorage.removeItem(key),
  };
}

export function sharedAuthOptions() {
  if (typeof window === 'undefined') return {};
  if (location.origin === crmOrigin) return { storageKey: sessionKey };
  if (sessionClients.has(location.origin)) return { storageKey: sessionKey, storage: connectStorage() };
  return {};
}
