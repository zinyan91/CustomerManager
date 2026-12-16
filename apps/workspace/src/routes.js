import { sessionCookies, renewSession } from "./session.js";
import { reposForScope, mapRepoRow } from "../../../src/lib/storageRepos";
import { fail, client, identity, pages } from "./access.js";
import { driveRead } from "./drive.js";

import {
  normalizeUsername,
  isValidUsername,
  USERNAME_ERROR,
} from "../../../supabase/functions/_shared/username";
import { mapOfficialDocRow } from "../../../src/lib/officialDoc/mapRow";
import { readTable } from "./tables.js";
const json = (body) => Response.json(body);
export async function route(req, env) {
  const { pathname: path, origin, searchParams: p } = new URL(req.url);
  if (path === "/" || path === "/index.html" || path === "/screen" || path === "/screen.html") {
    const id = p.get("id");
    if (["mdsdv", "card-policies", "service-fees", "rate-quote", "cof", "quiz-bank"].includes(id))
      return Response.redirect("https://tracuu.felixhome.tech/" + id, 302);
    const tab = ["dispatches", "storage", "blog"].includes(id) ? id : "";
    return Response.redirect("https://office.felixhome.tech/" + tab, 302);
  }
  if (!path.startsWith("/api/")) return env.ASSETS.fetch(req);
  if (req.method === "POST" && ["/api/login", "/api/logout", "/api/refresh"].includes(path)) {
    if (
      req.headers.get("origin") !== origin ||
      req.headers.get("content-type") !== "application/json"
    )
      fail("Yêu cầu không hợp lệ.");
    if (path === "/api/logout") return sessionCookies(null);
    if (path === "/api/refresh") return renewSession(req, env);
    const { username, password } = await req.json();
    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !password ||
      !username.trim()
    )
      fail("Nhập tài khoản và mật khẩu.", 400);
    const api = client(env),
      name = normalizeUsername(username);
    if (!name.includes("@") && !isValidUsername(name))
      fail(USERNAME_ERROR, 400);
    const session = name.includes("@")
      ? await api("/auth/v1/token?grant_type=password", {
          email: name,
          password,
        })
      : (
          await api("/functions/v1/username-login", {
            username: name,
            password,
          })
        ).session;
    if (!session?.access_token) fail("Không tạo được phiên đăng nhập.", 401);
    await identity(client(env, session.access_token));
    return sessionCookies(session);
  }
  if (req.method !== "GET" && req.method !== "HEAD")
    fail("Workspace chỉ cho phép đọc.", 405);
  const token = req.headers
    .get("cookie")
    ?.match(/(?:^|; )__Host-workspace=([^;]+)/)?.[1];
  if (!token) {
    const canRenew = /(?:^|;\s*)__Host-ws-refresh=[^;]+/.test(req.headers.get("cookie") || "");
    return Response.json({ error: "Vui lòng đăng nhập." }, {
      status: 401,
      headers: { "X-Workspace-Session": canRenew ? "renew" : "missing" },
    });
  }
  const api = client(env, token);
  let user;
  try {
    user = await identity(api);
  } catch (e) {
    if (e.status === 403 && /jwt|expired|session/i.test(e.message))
      fail("Phiên đăng nhập hết hạn.", 401);
    throw e;
  }
  const dispatch = user.allowed.includes("dispatches"),
    storage = user.allowed.includes("storage");
  if (path === "/api/me") return json(user);
  if (path.startsWith("/api/rest/")) return readTable(req, env, token, user);
  if (path === "/api/attachment" && dispatch) {
    const id = p.get("doc");
    if (!/^[0-9]+$/.test(id)) fail("Mã văn bản không hợp lệ.", 400);
    const [doc] = await api(
      "/rest/v1/OfficialDocuments?select=Files&Id=eq." + id,
    );
    const f = doc && mapOfficialDocRow(doc).files[Number(p.get("index"))];
    if (!f?.fileId || !f.repoId) fail("Không có tệp đính kèm.", 404);
    return driveRead(
      api,
      [{ id: f.repoId }],
      new URLSearchParams({ root: f.repoId, id: f.fileId }),
      true,
    );
  }
  if (
    path === "/api/drive" &&
    dispatch &&
    p.get("mode") === "download" &&
    p.get("scope") === "dispatches"
  ) {
    const fileId = p.get("id");
    if (!fileId || !/^[-a-zA-Z0-9_]+$/.test(fileId)) fail("Thiếu mã tệp.", 400);
    const filter = encodeURIComponent(JSON.stringify([{ fileId }]));
    const matched = await api(
      "/rest/v1/OfficialDocuments?select=Files&Files=cs." + filter + "&limit=1",
    );
    const file =
      matched.length &&
      mapOfficialDocRow(matched[0]).files.find((f) => f.fileId === fileId);
    if (file) return driveRead(api, [{ id: file.repoId }], p, true);
  }
  if (
    (storage || (dispatch && user.role === "master_admin")) &&
    ["/api/repos", "/api/drive"].includes(path)
  ) {
    const raw = await pages(
      api,
      "StorageRepos?select=Id,RepoId,Name,Kind,AssignedUserId&order=Id.asc",
    );
    const rows = raw.map(mapRepoRow);
    const scopes = [
      ...(storage ? ["storage"] : []),
      ...(dispatch ? ["dispatch"] : []),
    ];
    const allowed = scopes.flatMap((s) =>
      reposForScope(rows, user.role, user.id, s),
    );
    if (path === "/api/repos")
      return json(
        raw.filter((r) => allowed.some((a) => a.repoId === r.RepoId)),
      );
    if (!["meta", "list", "download"].includes(p.get("mode")))
      fail("Yêu cầu không hợp lệ.", 400);
    return driveRead(
      api,
      allowed.map((a) => ({ id: a.repoId })),
      p,
      p.get("mode") === "download",
    );
  }
  fail("Không có quyền mở mục này.");
}
