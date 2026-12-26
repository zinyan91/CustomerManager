type Identity = { user: { id: string }; access_token: string };

export function createSessionRead(
  base: string, anon: string, read: () => Promise<Identity | null>, send: typeof fetch,
) {
  const rest = new URL('/rest/v1/', base).href;
  let active: Identity | null = null;
  let revision = 0;
  let pending: Promise<Identity | null> | undefined;

  function observe(session: Identity | null) {
    if (session?.user.id !== active?.user.id) {
      revision++;
      pending = undefined;
    }
    active = session;
  }

  const request: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    if (!active || !url.startsWith(rest) || !['GET', 'HEAD'].includes(method.toUpperCase())) {
      return send(input, init);
    }
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const bearer = headers.get('authorization');
    const anonymous = bearer === 'Bearer ' + anon;
    if (!anonymous && bearer !== 'Bearer ' + active.access_token) return send(input, init);
    const start = revision;
    const initial = anonymous ? null : await send(input, init);
    if (initial && initial.status !== 401) return initial;
    if (start === revision && !init?.signal?.aborted) {
      const flight = pending ??= read();
      try {
        const session = await flight;
        if (start === revision && session && session.user.id === active?.user.id &&
            bearer !== 'Bearer ' + session.access_token && !init?.signal?.aborted) {
          headers.set('authorization', 'Bearer ' + session.access_token);
          return send(input, { ...init, headers });
        }
      } finally {
        if (pending === flight) pending = undefined;
      }
    }
    if (initial) return initial;
    throw new Error('Không lấy được phiên CRM. Vui lòng kiểm tra kết nối hoặc đăng nhập lại.');
  };
  return { observe, request };
}
