import { PostgrestClient } from "@supabase/postgrest-js";
import { read } from "./session.js";
const db = new PostgrestClient(location.origin + "/api/rest", {
  fetch: async (url, opts) => {
    const target = new URL(url);
    if (target.pathname === "/api/rest/StorageRepos")
      return read("/api/repos", opts);
    return read(target, opts);
  },
});
export const supabase = {
  from: (table) => db.from(table),
  rpc: async () => ({ error: { message: "Workspace chỉ cho phép đọc." } }),
  functions: {
    invoke: async () => ({ error: { message: "Workspace chỉ cho phép đọc." } }),
  },
  auth: { getSession: async () => ({ data: { session: null } }) },
};
