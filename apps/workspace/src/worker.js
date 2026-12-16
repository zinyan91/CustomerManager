import logo from "../../../public/felix-icon-192.png";
import { route } from "./routes.js";
export default {
  async fetch(req, env) {
    let res;
    try {
      res =
        new URL(req.url).pathname === "/felix-icon-192.png"
          ? new Response(logo, { headers: { "Content-Type": "image/png" } })
          : await route(req, env);
    } catch (e) {
      res = Response.json(
        {
          error: e.status ? e.message : "Không kết nối được dịch vụ Workspace.",
        },
        { status: e.status || 502 },
      );
    }
    const out = new Response(res.body, res);
    out.headers.set("Cache-Control", "private, no-store");
    out.headers.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'self' blob:; frame-ancestors 'self'; frame-src 'self' blob:; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; base-uri 'none'; form-action 'self'",
    );
    out.headers.set("X-Content-Type-Options", "nosniff");
    out.headers.set("Referrer-Policy", "no-referrer");
    return out;
  },
};
