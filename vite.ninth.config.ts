import { defineConfig } from "vite";
export default defineConfig({
  publicDir: "public/ninth",
  build: { outDir: "dist/ninth", rollupOptions: { input: "ninth.html" } },
  server: { host: "127.0.0.1" },
});
