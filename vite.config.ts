import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/")) {
            // Group Pixi's shared map code, leaving its renderer selection
            // free to import WebGL, WebGPU or Canvas on demand.
            if (/\/pixi\.js\/lib\/(app|scene|environment-browser)\//.test(id))
              return "atlas";
            if (
              id.includes("/recharts/") ||
              id.includes("/d3-") ||
              id.includes("/victory-vendor/")
            )
              return "charts";
            if (
              id.includes("/react-dom/") ||
              id.includes("/node_modules/react/") ||
              id.includes("/react-reconciler/") ||
              id.includes("/scheduler/")
            )
              return "react";
          }
        },
      },
    },
  },
});
