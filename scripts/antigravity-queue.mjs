export function createQueue(limit, capacity) {
  const waiting = new Set();
  let active = 0;
  function release() {
    const next = waiting.values().next().value;
    if (next) next();
    else active--;
  }
  return async signal => {
    if (signal.aborted) return;
    if (active < limit) {
      active++;
      return release;
    }
    if (waiting.size >= capacity) return;
    return new Promise(resolve => {
      function resume() {
        waiting.delete(resume);
        signal.removeEventListener('abort', resume);
        resolve(signal.aborted ? undefined : release);
      }
      waiting.add(resume);
      signal.addEventListener('abort', resume, { once: true });
    });
  };
}
