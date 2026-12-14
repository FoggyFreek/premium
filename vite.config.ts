import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/")) {
            if (id.includes("/pixi.js/") || id.includes("/@pixi/"))
              return "atlas";
            if (
              id.includes("/recharts/") ||
              id.includes("/d3-") ||
              id.includes("/victory-vendor/")
            )
              return "charts";
            if (
              id.includes("/react-dom/") ||
              id.includes("/react/") ||
              id.includes("/scheduler/")
            )
              return "react";
          }
        },
      },
    },
  },
});
