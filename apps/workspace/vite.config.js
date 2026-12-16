import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { resolve } from "node:path";
const adapter = (key, file) => ({
  find: new RegExp("^(?:.*?/)?" + key + "(?:\\.tsx?)?$"),
  replacement: resolve("screen", file),
});
export default defineConfig({
  plugins: [react(), tailwind()],
  resolve: {
    alias: [
      adapter("lib/supabase", "database.js"),
      adapter("(?:\\.\\./)+supabase", "database.js"),
      adapter(
        "context/(?:AuthContext|ModulesContext|UserScopeContext)",
        "session.js",
      ),
      adapter("(?:drive/)?driveToken", "drive.js"),
      {
        find: "../dispatch/OfficialDocDetail",
        replacement: resolve("screen/DocumentPanel.jsx"),
      },
    ],
  },
  build: { rollupOptions: { input: resolve("screen.html") } },
});
