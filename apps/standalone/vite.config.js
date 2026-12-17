import { cpSync } from 'node:fs';
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig(({ mode, command }) => {
  if (!["office", "tracuu", "docs", "reports"].includes(mode)) throw Error("Chọn --mode office, tracuu, docs hoặc reports");
  return {
    root: "apps/standalone",
    envDir: "../..",
    plugins: [
      mode === 'docs' && {
        name: 'appraisal-templates',
        writeBundle() {
          cpSync('apps/standalone/appraisal', 'apps/standalone/dist/docs/appraisal', {
            recursive: true,
            filter: path => !/BM0[1-5]\./.test(path),
          });
        },
      },
      react(),
      tailwind(),
      {
        name: "reports-entry",
        transformIndexHtml: {
          order: "pre",
          handler: html => command === "serve" && (mode === "docs" || mode === "reports")
            ? html.replace("../../src/standalone.tsx", `/${mode}-entry.ts`)
            : mode === "reports"  ? html.replace("src/standalone.tsx", "src/reports.tsx") : html,
        },
      },
    ],
    build: { outDir: "dist/" + mode },
  };
});
