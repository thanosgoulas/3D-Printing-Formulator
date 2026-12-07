import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import path from "node:path";

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: { alias: {
    "@": path.resolve(import.meta.dirname, "src"),
    // jsPDF optional extras we never use (HTML/SVG rendering)
    html2canvas: path.resolve(import.meta.dirname, "src/lib/empty.ts"),
    dompurify: path.resolve(import.meta.dirname, "src/lib/empty.ts"),
    canvg: path.resolve(import.meta.dirname, "src/lib/empty.ts"),
  } },
  build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 10_000 },
});
