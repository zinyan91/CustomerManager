import { read } from "./session";
export const driveContext = {
  getAccess: async () => ({ access: "read", accessToken: "" }),
  invalidate() {},
  async fetchFn(url, init) {
    if (init.method && init.method !== "GET")
      throw Error("Workspace chỉ cho phép đọc.");
    const { pathname, searchParams: p } = new URL(url);
    const query = p.get("q");
    const request = async (params) => {
      const r = await read(
        "/api/drive?" +
          new URLSearchParams({
            ...params,
            scope: new URLSearchParams(location.search).get("id"),
          }),
        { signal: init.signal },
      );
      if (!r.ok) throw Error((await r.json()).error);
      return r;
    };
    if (query) {
      const parents = Array.from(
        query.matchAll(/'([A-Za-z0-9_-]+)' in parents/g),
        (m) => m[1],
      );
      if (!parents.length) throw Error("Thiếu mã thư mục.");
      const files = [];
      for (const id of parents) {
        let page = "";
        do {
          const res = await request({ mode: "list", id, page });
          const result = await res.json();
          files.push(...result.files);
          page = result.nextPageToken;
        } while (page);
      }
      return Response.json({ files });
    }
    const id = pathname.split("/")[4];
    return request({
      id,
      mode: p.has("alt") || pathname.endsWith("/export") ? "download" : "meta",
    });
  },
};
