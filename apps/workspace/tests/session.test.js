import { afterEach, expect, test, vi } from "vitest";
import worker from "../src/worker.js";
import { sessionCookies } from "../src/session.js";
import { sessionRead } from "../public/session.js";

const origin = "https://workspace.test";
const env = { SUPABASE_URL: "https://db.test", SUPABASE_ANON_KEY: crypto.randomUUID() };
function call(cookie, action = "refresh", source = origin) {
  return worker.fetch(new Request(origin + "/api/" + action, {
    method: "POST",
    headers: { origin: source, cookie, "content-type": "application/json" },
    body: "{}",
  }), env);
}
afterEach(() => vi.unstubAllGlobals());

test("Gia hạn bằng cookie HttpOnly, thay cả hai mã và không trả mã trong JSON", async () => {
  const refresh = crypto.randomUUID();
  const session = { access_token: crypto.randomUUID(), refresh_token: crypto.randomUUID(), expires_in: 3600 };
  vi.stubGlobal("fetch", vi.fn(async (url, opts) => {
    expect(url).toBe(env.SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token");
    expect(JSON.parse(opts.body)).toEqual({ refresh_token: refresh });
    return Response.json(session);
  }));
  const r = await call("__Host-ws-refresh=" + refresh);
  expect(await r.json()).toEqual({ok:true});
  const cookies = r.headers.getSetCookie();
  expect(cookies).toHaveLength(3);
  expect(cookies[0]).toContain(session.access_token + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600");
  expect(cookies[1]).toContain(session.refresh_token + "; Path=/; HttpOnly; Secure; SameSite=Strict");
  expect(cookies[2]).toContain("Max-Age=3480");
});
test("Chặn yêu cầu khác nguồn, thiếu phiên và xóa cookie khi đăng xuất", async () => {
  expect((await call("", "refresh", "https://other.test")).status).toBe(403);
  expect((await call("")).status).toBe(401);
  const logout = await call("", "logout");
  expect(logout.headers.getSetCookie().every(c => c.endsWith("Max-Age=0"))).toBe(true);
});
test("Lỗi tạm thời giữ phiên, mã bị thu hồi xóa phiên", async () => {
  const key = "__Host-ws-refresh=" + crypto.randomUUID();
  vi.stubGlobal("fetch",vi.fn().mockResolvedValueOnce(Response.json({error:"busy"},{status:503}))
    .mockResolvedValueOnce(Response.json({error:"expired"},{status:400})));
  const busy = await call(key);
  expect(busy.status).toBe(503);
  expect(busy.headers.has("set-cookie")).toBe(false);
  const expired = await call(key);
  expect(expired.status).toBe(401);
  expect(expired.headers.getSetCookie()).toHaveLength(3);
});
test("Các lượt đọc đồng thời chỉ gia hạn một lần và thử lại mỗi lượt một lần", async () => {
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("navigator", {});
  let renewals = 0, reads = 0;
  vi.stubGlobal("fetch",vi.fn(async url => {
    if (url === "/api/refresh") {
      renewals++;
      return Response.json({ok:true});
    }
    reads++;
    return new Response(null, {status:401});
  }));
  const results = await Promise.all([sessionRead("/api/me"), sessionRead("/api/me")]);
  expect(results.map(r=>r.status)).toEqual([401,401]);
  expect([renewals,reads]).toEqual([1,4]);
});
test("Không lưu mã cũ khi tài khoản mới thiếu mã gia hạn", () => {
  const r = sessionCookies({access_token:crypto.randomUUID(),expires_in:300});
  expect(r.headers.getSetCookie()[1]).toContain("Max-Age=0");
});
