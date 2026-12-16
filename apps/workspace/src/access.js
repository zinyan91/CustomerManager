import { screens } from "../public/catalog.js";
import { isAppRole } from "../../../src/lib/permissions";
import {
  canOpenScreen,
  normalizeDisabledFeatures,
  resolveModules,
} from "../../../src/lib/modules";
import { mapRepoRow, reposForScope } from "../../../src/lib/storageRepos";
export function fail(message, status = 403) {
  throw Object.assign(new Error(message), { status });
}

export function rights(role, row, ids = screens.map(([id]) => id)) {
  if (!isAppRole(role)) fail("Tài khoản chưa được cấp vai trò.");
  const admin = role === "master_admin" || role === "user_admin";
  const modules = resolveModules(row ? (row.Modules ?? []) : null, admin);
  const disabled = admin
    ? []
    : normalizeDisabledFeatures(row?.DisabledFeatures);
  return ids.map((id) => canOpenScreen(modules, id, disabled));
}
export function repos(rows, role, id) {
  return reposForScope(rows.map(mapRepoRow), role, id, "storage").map((r) => ({
    id: r.repoId,
    title: r.name,
  }));
}
export async function readJson(r) {
  if (r.status >= 300 && r.status < 400)
    fail("Dịch vụ yêu cầu chuyển hướng ngoài dự kiến.", 502);
  const body = await r.json().catch(() => null);
  if (!r.ok || !body)
    fail(
      body?.error?.message ||
        body?.msg ||
        body?.message ||
        body?.error_description ||
        body?.error ||
        "Không đọc được phản hồi dịch vụ.",
      r.ok ? 502 : r.status,
    );
  return body;
}
export function client(env, token) {
  const key = env.SUPABASE_ANON_KEY;
  if (!key) fail("Chưa cấu hình biến môi trường SUPABASE_ANON_KEY", 503);
  if (!env.SUPABASE_URL)
    fail("Chưa cấu hình biến môi trường SUPABASE_URL", 503);
  return async (path, body) =>
    readJson(
      await fetch(env.SUPABASE_URL + path, {
        method: body ? "POST" : "GET",
        redirect: "manual",
        headers: {
          apikey: key,
          ...(token
            ? { Authorization: `Bearer ${token}` }
            : { Authorization: `Bearer ${key}` }),
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
    );
}
export async function identity(api) {
  const user = await api("/auth/v1/user");
  if (
    !user.id ||
    (user.banned_until && Date.parse(user.banned_until) > Date.now())
  )
    fail("Tài khoản không khả dụng.");
  const filter = "?UserId=eq." + encodeURIComponent(user.id);
  const [profile] = await api(
    "/rest/v1/UserRoles" + filter + "&select=Role,FullName",
  );
  const [row] =
    profile?.Role === "user"
      ? await api("/rest/v1/UserModules" + filter + "&select=*")
      : [];
  const permissions = rights(profile?.Role, row);
  return {
    id: user.id,
    name: profile?.FullName || user.email,
    role: profile?.Role,
    allowed: screens.filter((_, i) => permissions[i]).map(([id]) => id),
  };
}
export async function pages(api, query) {
  const rows = [];
  for (;;) {
    const chunk = await api(
      "/rest/v1/" + query + "&limit=500&offset=" + rows.length,
    );
    if (!chunk.length) return rows;
    rows.push(...chunk);
  }
}
