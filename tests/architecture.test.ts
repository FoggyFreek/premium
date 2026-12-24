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

test("engine modules never import each other in a loop", () => {
  // Type-only imports disappear at build time, so they may point both ways.
  const imports = new Map<string, string[]>();
  for (const file of readdirSync("src/engine")) {
    const name = file.replace(/\.ts$/, "");
    const source = ts.createSourceFile(
      file,
      readFileSync("src/engine/" + file, "utf8"),
      ts.ScriptTarget.Latest,
    );
    const targets: string[] = [];
    for (const s of source.statements) {
      if (!ts.isImportDeclaration(s) && !ts.isExportDeclaration(s)) continue;
      const clause = ts.isImportDeclaration(s) ? s.importClause : s;
      const named = ts.isImportDeclaration(s)
        ? s.importClause?.namedBindings
        : s.exportClause;
      const onlyTypes =
        !!clause?.isTypeOnly ||
        (!!named &&
          (ts.isNamedImports(named) || ts.isNamedExports(named)) &&
          !(ts.isImportDeclaration(s) && s.importClause?.name) &&
          named.elements.every((e) => e.isTypeOnly));
      const path = s.moduleSpecifier as ts.StringLiteral | undefined;
      if (!onlyTypes && path?.text.startsWith("./"))
        targets.push(path.text.slice(2));
    }
    imports.set(name, targets);
  }
  assert.ok([...imports.values()].flat().length > 100);
  const finished = new Set<string>();
  const loops: string[] = [];
  function visit(name: string, path: string[]) {
    if (path.includes(name))
      return void loops.push(
        [...path.slice(path.indexOf(name)), name].join(" → "),
      );
    if (finished.has(name)) return;
    for (const next of imports.get(name) ?? []) visit(next, [...path, name]);
    finished.add(name);
  }
  for (const name of imports.keys()) visit(name, []);
  assert.deepEqual(loops, []);
});
