import { afterEach, expect, test, vi } from "vitest";
import worker from "../src/worker.js";
import { changeTabs } from "../public/model.js";
import { permitted } from "../public/catalog.js";
import { pdfFiles } from "../screen/pdf.js";

afterEach(() => vi.unstubAllGlobals());

function request(route, method = "GET", authorized = true) {
  const headers = authorized
    ? { cookie: "__Host-workspace=" + crypto.randomUUID() }
    : {};
  return worker.fetch(
    new Request("https://workspace.test/api/" + route, { method, headers }),
    { SUPABASE_URL: "https://db.test", SUPABASE_ANON_KEY: crypto.randomUUID() },
  );
}
function mockCRM(modules, disabled = []) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options) => {
      expect(options.method).toBe("GET");
      const { pathname, searchParams } = new URL(url);
      if (pathname === "/auth/v1/user") return Response.json({ id: "u" });
      if (pathname === "/rest/v1/UserRoles")
        return Response.json([{ Role: "user" }]);
      if (pathname === "/rest/v1/UserModules")
        return Response.json([
          { Modules: modules, DisabledFeatures: disabled },
        ]);
      if (pathname === "/rest/v1/OfficialDocuments")
        return Response.json(
          searchParams.get("offset") === "0"
            ? [
                {
                  Id: 2,
                  Title: "Hợp đồng",
                  Category: "hop-dong",
                  Files: [
                    null,
                    {
                      kind: "goc",
                      repoId: "d",
                      path: "a",
                      name: "abc.pdf",
                      fileId: "f",
                    },
                  ],
                },
              ]
            : [],
        );
      throw Error("Unexpected request");
    }),
  );
}
test("Chỉ cho đọc khi có phiên và có quyền", async () => {
  expect(
    (await request("rest/OfficialDocuments?select=*", "GET", false)).status,
  ).toBe(401);
  for (const m of ["POST", "PATCH", "PUT", "DELETE"])
    expect((await request("rest/OfficialDocuments?select=*", m)).status).toBe(
      405,
    );
  mockCRM(["dispatch"], ["dispatches"]);
  expect((await request("rest/OfficialDocuments?select=*")).status).toBe(403);
  expect((await request("repos")).status).toBe(403);
});

test("Bảng văn thư giữ bộ lọc và phân trang, chặn liên kết bảng khác", async () => {
  mockCRM(["dispatch"]);
  const data = await (
    await request(
      "rest/OfficialDocuments?select=*&offset=0&limit=15&Category=eq.hop-dong",
    )
  ).json();
  expect(data[0].Title).toBe("Hợp đồng");
  expect(fetch.mock.calls.at(-1)[0]).toContain(
    "offset=0&limit=15&Category=eq.hop-dong",
  );
  expect(
    (await request("rest/OfficialDocuments?select=*,Customers(*)")).status,
  ).toBe(400);
  expect((await request("rest/Customers?select=*")).status).toBe(403);
});
test("Liên kết Blog cũ chuyển đến tên miền mới", async () => {
  const response = await worker.fetch(new Request("https://workspace.test/screen?id=blog"), {});
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe("https://office.felixhome.tech/blog");
});

test.each([
  ["/", "office.felixhome.tech/"],
  ["/screen?id=storage", "office.felixhome.tech/storage"],
  ["/screen?id=cof", "tracuu.felixhome.tech/cof"],
  ["/screen?id=https://example.org", "office.felixhome.tech/"],
])("Chuyển đường dẫn cũ %s", async (path, destination) => {
  const result = await worker.fetch(new Request("https://workspace.test" + path), {});
  expect(result.headers.get("location")).toBe("https://" + destination);
});

test("Blog đã tách, Tra cứu có sáu mục theo quyền", async () => {
  mockCRM(["tools", "rates", "quiz"]);
  const profile = await (await request("me")).json();
  const groups = permitted(profile.allowed);
  expect(groups.map((g) => g.title)).toEqual(["Tra cứu"]);
  expect(profile.allowed).not.toContain("blog");
  expect(groups[0].items).toHaveLength(6);
  expect(groups[0].items.some(([id]) => id === "blog")).toBe(false);
  mockCRM(["tools"], ["mdsdv", "blog"]);
  expect((await (await request("me")).json()).allowed).toEqual([
    "card-policies",
    "service-fees",
  ]);
  expect((await request("rest/BlogPosts?select=*")).status).toBe(403);
});
test("Mở lại chức năng chỉ kích hoạt tab cũ", () => {
  const initial = { open: ["storage", "mdsdv"], active: "storage" };
  const selected = changeTabs(initial, "mdsdv");
  expect(selected.open).toBe(initial.open);
  expect(selected.active).toBe("mdsdv");
  expect(changeTabs(selected, "mdsdv", true)).toEqual({
    open: ["storage"],
    active: "storage",
  });
});
test("PDF gốc đứng trước biểu mẫu và giữ chỉ số tệp", () => {
  const files = [
    { name: "Mẫu.pdf", kind: "bieu-mau", fileId: "a" },
    { name: "Bảng.xlsx", fileId: "b" },
    { name: "Gốc.PDF", kind: "goc", fileId: "c" },
  ];
  expect(pdfFiles(files).map((f) => f.index)).toEqual([2, 0]);
  expect(pdfFiles([files[1]])).toEqual([]);
});
test.each(["user.test", "user@example.test"])(
  "Đăng nhập %s trên Worker và nhận cookie phiên",
  async (username) => {
    const token = crypto.randomUUID();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url, options) => {
        if (options.redirect !== "manual")
          throw new TypeError("Unsupported redirect mode");
        const path = new URL(url).pathname;
        const session = { access_token: token, refresh_token: crypto.randomUUID(), expires_in: 3600 };
        if (path === "/functions/v1/username-login")
          return Response.json({ session });
        if (path === "/auth/v1/token") return Response.json(session);
        expect(options.headers.Authorization).toBe("Bearer " + token);
        if (path === "/auth/v1/user") return Response.json({ id: "u" });
        if (path === "/rest/v1/UserRoles")
          return Response.json([{ Role: "user" }]);
        if (path === "/rest/v1/UserModules")
          return Response.json([{ Modules: ["dispatch"] }]);
        throw Error("Unexpected request");
      }),
    );
    const env = {
      SUPABASE_URL: "https://db.test",
      SUPABASE_ANON_KEY: crypto.randomUUID(),
    };
    const origin = "https://workspace.test";
    const res = await worker.fetch(
      new Request(origin + "/api/login", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ username, password: crypto.randomUUID() }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const cookie = res.headers.get("set-cookie");
    expect(cookie).toContain("HttpOnly; Secure");
    expect(res.headers.getSetCookie()[1]).toMatch(/^__Host-ws-refresh=.+; Path=\/; HttpOnly; Secure;/);
    const loadProfile = () => worker.fetch(
      new Request(origin + "/api/me", {
        headers: { cookie: cookie.split(";")[0] },
      }),
      env,
    );
    for (let attempt = 0; attempt < 2; attempt++) {
      const me = await loadProfile();
      expect(me.status).toBe(200);
      expect((await me.json()).allowed).toEqual(["dispatches"]);
    }
  },
);
test("Không chuyển tiếp thông tin phiên đến địa chỉ khác", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.redirect("https://example.test", 302)),
  );
  const res = await request("me");
  expect(res.status).toBe(502);
  expect(res.headers.has("location")).toBe(false);
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("Văn thư trả PDF nội tuyến theo tệp đã liên kết, không nhận mã Drive tùy ý", async () => {
  const file = {
    kind: "goc",
    repoId: "folder",
    path: "scan.pdf",
    name: "scan.pdf",
    fileId: "document",
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      const { pathname, searchParams } = new URL(url);
      if (pathname === "/auth/v1/user") return Response.json({ id: "u" });
      if (pathname === "/rest/v1/UserRoles")
        return Response.json([{ Role: "user" }]);
      if (pathname === "/rest/v1/UserModules")
        return Response.json([{ Modules: ["dispatch"] }]);
      if (pathname === "/rest/v1/OfficialDocuments")
        return Response.json([{ Files: [file] }]);
      if (pathname === "/functions/v1/drive-token")
        return Response.json({ data: { accessToken: crypto.randomUUID() } });
      if (pathname.endsWith("/document"))
        return searchParams.has("alt")
          ? new Response("%PDF-1.4")
          : Response.json({
              parents: ["folder"],
              name: "scan.pdf",
              mimeType: "application/octet-stream",
            });
      throw Error("Unexpected request");
    }),
  );
  const r = await request("attachment?doc=1&index=0");
  expect(r.status).toBe(200);
  expect(r.headers.get("content-type")).toBe("application/pdf");
  expect(r.headers.get("content-disposition")).toMatch(/^inline/);
  expect(await r.text()).toBe("%PDF-1.4");
  expect((await request("attachment?doc=1&index=1")).status).toBe(404);
});
