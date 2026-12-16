import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import ts from "typescript";

// Each layer may import from itself and from the layers before it.
const layers = [
  "config",
  "engine",
  "lib",
  "stores",
  "components",
  "features",
  "app",
];

test("imports follow the layers and features stay independent", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /\.tsx?$/.test(file) && file !== "main.tsx");
  assert.ok(files.length > 50);
  const problems: string[] = [];
  for (const file of files) {
    const [layer, feature] = file.split("/");
    assert.ok(layers.includes(layer), file + " is outside the known layers");
    const source = readFileSync("src/" + file, "utf8");
    for (const { fileName } of ts.preProcessFile(source).importedFiles) {
      if (!fileName.startsWith(".")) continue;
      const target = posix.join(posix.dirname(file), fileName);
      const [to, other] = target.split("/");
      if (
        layers.indexOf(to) > layers.indexOf(layer) ||
        (layer === "features" && to === "features" && other !== feature)
      )
        problems.push(file + " imports " + target);
    }
  }
  assert.deepEqual(problems, []);
});
