import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
  build: {
    outDir: "../public",
    emptyOutDir: false,
    rollupOptions: {
      input: ["index", "upload", "batch", "results"].map((name) =>
        resolve(import.meta.dirname, name + ".html"),
      ),
    },
  },
});
