import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { mkdirSync } from "node:fs";
import { Readable } from "node:stream";
import { localScores, sqlite } from "./scripts/localScores";
import { onRequest } from "./functions/api/scores";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "local-scores",
      configureServer(server) {
        if (!sqlite) return;
        mkdirSync("reports", { recursive: true });
        const SCORES = localScores("reports/scores.sqlite");
        server.httpServer?.once("close", SCORES.close);
        server.middlewares.use("/api/scores", async (req, res, next) => {
          try {
            const request = new Request(new URL(req.url!, "http://localhost"), {
              method: req.method,
              headers: new Headers({
                "content-type": req.headers["content-type"] ?? "",
                authorization: req.headers.authorization ?? "",
              }),
              ...((req.method === "POST" || req.method === "PUT") && {
                body: Readable.toWeb(req) as ReadableStream<Uint8Array>,
                duplex: "half",
              }),
            });
            const response = await onRequest({
              request,
              env: { SCORES, VERIFY_TOKEN: process.env.VERIFY_TOKEN },
            });
            res.writeHead(
              response.status,
              Object.fromEntries(response.headers),
            );
            res.end(await response.text());
          } catch (error) {
            next(error);
          }
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/src/lib/locales/nl/engine/")) return "nl-simulation";
          if (id.includes("/src/lib/locales/nl/")) return "nl";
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
