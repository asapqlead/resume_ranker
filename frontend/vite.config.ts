import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  // Only standalone Vite needs a proxy. Vercel routes the public paths itself.
  server: process.env.VERCEL
    ? {}
    : {
        proxy: { "^/(api/|health$)": "http://127.0.0.1:8000" },
      },
  build: {
    rollupOptions: {
      input: ["index", "upload", "batch", "results"].map((name) =>
        resolve(import.meta.dirname, name + ".html"),
      ),
    },
  },
});
