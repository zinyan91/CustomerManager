import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  if (!["blog", "docs"].includes(mode)) throw Error("Chọn --mode blog hoặc --mode docs");
  return {
    root: "apps/standalone",
    envDir: "../..",
    plugins: [react(), tailwind()],
    build: { outDir: "dist/" + mode },
  };
});
