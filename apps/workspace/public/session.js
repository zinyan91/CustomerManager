function marker() {
  return document.cookie.match(/(?:^|;\s*)__Host-ws-renew=([^;]+)/)?.[1];
}

export function withSessionLock(action) {
  return navigator.locks
    ? navigator.locks.request("workspace-session", action)
    : action();
}

let pending;
function renew(previous) {
  if (!pending) {
    pending = withSessionLock(async () => {
      const current = marker();
      if (current && current !== previous) return true;
      const response = await fetch("/api/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (response.status === 401) return false;
      if (!response.ok) {
        const data = await response.json();
        throw Error(data.error);
      }
      return true;
    }).finally(() => { pending = undefined; });
  }
  return pending;
}

export async function sessionRead(url, options) {
  const previous = marker();
  const response = await fetch(url, options);
  if (response.status !== 401 || options?.signal?.aborted) return response;
  if (response.headers.get("X-Workspace-Session") === "missing") return response;
  if (!(await renew(previous))) return response;
  return fetch(url, options);
}

export function watchSession() {
  let stopped = false;
  async function check() {
    if (stopped || document.hidden || marker()) return;
    try {
      if (!(await renew())) stopped = true;
    } catch {
      return;
    }
  }
  setInterval(check, 30000);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("online", check);
  check();
}
