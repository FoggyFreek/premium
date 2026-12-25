import { build } from "esbuild";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const svg = async (path) =>
  "data:image/svg+xml;base64," + (await readFile(path)).toString("base64");
const logos = {};
for (const name of await readdir("public/partners")) {
  logos["/partners/" + name] = await svg("public/partners/" + name);
}
const { outputFiles, metafile } = await build({
  entryPoints: ["design/data-room/mock.jsx"],
  bundle: true,
  write: false,
  outdir: "reports",
  minify: true,
  jsx: "automatic",
  loader: { ".woff2": "dataurl", ".woff": "dataurl" },
  metafile: true,
  plugins: [
    {
      name: "offline-preview",
      setup(builder) {
        builder.onResolve({ filter: /\/stores\/game$/ }, () => ({
          path: resolve("design/data-room/previewStore.js"),
        }));
        // Include the carrier logos in the standalone previews.
        builder.onLoad({ filter: /[/\\]Carrier\.tsx$/ }, async ({ path }) => {
          const source = await readFile(path, "utf8");
          return {
            contents: source.replace(
              "src={partnerLogoSrc(name)}",
              "src={" + JSON.stringify(logos) + "[partnerLogoSrc(name)]}",
            ),
            loader: "tsx",
          };
        });
      },
    },
  ],
});
if (Object.keys(metafile.inputs).some((path) => path.startsWith("src/stores/")))
  throw Error("A mockup must not access the game store.");
const asset = (ext) => outputFiles.find((f) => f.path.endsWith(ext)).text;
const script = asset(".js")
  .replaceAll("/shield.svg", await svg("public/shield.svg"))
  .replaceAll(/<\/script/gi, "<\\/script");
await mkdir("reports", { recursive: true });
// Serve the same isolated bundle through Vite. Its normal module resolution
// would import the real store through the analyst and investigation panels.
await writeFile("reports/data-room.js", script);
await writeFile("reports/data-room.css", asset(".css"));
for (const variant of ["list", "questions"]) {
  await writeFile(
    "reports/data-room-" + variant + ".html",
    `<!doctype html>
<html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PREMIUM · Dataroom</title><style>${asset(".css")}</style>
<div id="preview" data-variant="${variant}"></div><script>${script}</script></html>`,
  );
}
