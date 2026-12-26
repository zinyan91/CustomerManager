export function createQueue(limit, capacity) {
  const waiting = new Set();
  let active = 0;

  function makeRelease() {
    let done = false;
    return () => {
      if (done) return;
      done = true;
      release();
    };
  }

  function release() {
    while (waiting.size > 0) {
      const next = waiting.values().next().value;
      waiting.delete(next);
      if (next.resume()) return;
    }
    active--;
  }

  return async signal => {
    if (signal.aborted) return;
    if (active < limit) {
      active++;
      return makeRelease();
    }
    if (waiting.size >= capacity) return;
    return new Promise(resolve => {
      const entry = {
        resume() {
          waiting.delete(entry);
          signal.removeEventListener('abort', onAbort);
          if (signal.aborted) {
            resolve(undefined);
            return false;
          }
          resolve(makeRelease());
          return true;
        },
      };
      function onAbort() {
        waiting.delete(entry);
        resolve(undefined);
      }
      waiting.add(entry);
      signal.addEventListener('abort', onAbort, { once: true });
    });
  };
}
