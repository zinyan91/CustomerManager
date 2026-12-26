import { crmOrigin, sessionClients, sessionKey } from './sessionOrigins';

if (location.origin === crmOrigin && parent !== window && parent === top) {
  window.addEventListener('message', event => {
    if (event.source !== parent || !sessionClients.has(event.origin)) return;
    const [port] = event.ports;
    if (!port || (event.data !== 'felix-auth-v1' && event.data !== 'felix-auth-v2')) return;
    port.onmessage = ({ data }) => {
      const { id, action, value } = data;
      try {
        if (action === 'set' && typeof value === 'string') localStorage.setItem(sessionKey, value);
        else if (action === 'remove') localStorage.removeItem(sessionKey);
        else if (action !== 'get') throw Error('Yêu cầu phiên không hợp lệ');
        port.postMessage({ id, value: action === 'get' ? localStorage.getItem(sessionKey) : null });
      } catch (error) {
        port.postMessage({ id, error: String(error) });
      }
    };
    window.addEventListener('storage', e => {
      if (e.key === sessionKey || e.key === null) port.postMessage({ changed: true });
    });
    port.postMessage({ ready: true });
  });
}
