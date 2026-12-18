// Run from the repository root. Keep the prototype independent of game storage.
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const { outputFiles, metafile } = await build({
  entryPoints: ["design/rd-backlog/mock.jsx"],
  bundle: true,
  write: false,
  outdir: "reports",
  minify: true,
  jsx: "automatic",
  loader: { ".woff2": "dataurl", ".woff": "dataurl" },
  plugins: [
    {
      name: "isolated-game",
      setup(builder) {
        builder.onResolve({ filter: /\/stores\/game$/ }, () => ({
          path: resolve("design/rd-backlog/fixture.js"),
        }));
      },
    },
  ],
  metafile: true,
});
if (
  Object.keys(metafile.inputs).some((path) => path.startsWith("src/stores/"))
) {
  throw new Error("The design must not load a live game store.");
}
const asset = (ext) => outputFiles.find((f) => f.path.endsWith(ext)).text;
const shield = (await readFile("public/shield.svg")).toString("base64");
await mkdir("reports", { recursive: true });
await writeFile(
  "reports/rd-backlog.html",
  `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PREMIUM · R&amp;D design preview</title>
<style>${asset(".css")}</style><div id="root"></div>
<script>${asset(".js")
    .replaceAll("/shield.svg", "data:image/svg+xml;base64," + shield)
    .replaceAll(/<\/script/gi, "<\\/script")}</script></html>`,
);
