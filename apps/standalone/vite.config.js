import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  if (!["office", "tracuu", "docs", "reports"].includes(mode)) throw Error("Chọn --mode office, tracuu, docs hoặc reports");
  return {
    root: "apps/standalone",
    envDir: "../..",
    plugins: [
      react(),
      tailwind(),
      {
        name: "reports-entry",
        transformIndexHtml: {
          order: "pre",
          handler: html => mode === "reports" ? html.replace("src/standalone.tsx", "src/reports.tsx") : html,
        },
      },
    ],
    build: { outDir: "dist/" + mode },
  };
});
