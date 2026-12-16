import { client, fail } from "./access.js";

const lifetime = 365 * 24 * 3600;

export function sessionCookies(session) {
  const headers = new Headers();
  const age = session ? Math.max(1, Math.floor(session.expires_in || 3600)) : 0;
  function set(name, value, seconds, httpOnly = true) {
    headers.append("Set-Cookie",
      `__Host-${name}=${value}; Path=/; ${httpOnly ? "HttpOnly; " : ""}Secure; SameSite=Strict; Max-Age=${seconds}`);
  }
  set("workspace", session?.access_token ?? "", age);
  set("ws-refresh", session?.refresh_token ?? "", session?.refresh_token ? lifetime : 0);
  set("ws-renew", session?.refresh_token ? crypto.randomUUID() : "",
    session?.refresh_token ? age - Math.min(120, Math.floor(age / 3)) : 0, false);
  return Response.json({ ok: true }, { headers });
}

export async function renewSession(req, env) {
  const token = req.headers.get("cookie")?.match(/(?:^|;\s*)__Host-ws-refresh=([^;]+)/)?.[1];
  if (!token) fail("Vui lòng đăng nhập.", 401);
  let session;
  try {
    session = await client(env)("/auth/v1/token?grant_type=refresh_token", {
      refresh_token: token,
    });
  } catch (error) {
    if (![400, 401, 403, 422].includes(error.status)) throw error;
    const { headers } = sessionCookies(null);
    return Response.json({ error: "Phiên đăng nhập hết hạn." }, { status: 401, headers });
  }
  if (!session?.access_token || !session.refresh_token)
    fail("Không thể gia hạn phiên.", 502);
  return sessionCookies(session);
}
