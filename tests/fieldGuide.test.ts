import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { setLanguage, translator } from "../src/lib/i18n";
import { nl } from "../src/lib/locales/nl";
import {
  guideEntries,
  sectionOf,
  sections,
} from "../src/features/learning/guideIndex";
import {
  kpis,
  rules,
  terms,
  sources,
} from "../src/features/learning/reference";

test("the glossary includes every KPI, with translated, searchable entries and valid cross-references", (t) => {
  t.after(() => setLanguage("en"));
  const entries = [...kpis, ...terms, ...rules];
  const names = new Set(entries.map((e) => e.title));
  assert.equal(names.size, entries.length);
  const tr = translator("fieldGuide");
  for (const key of sections) assert.ok(Object.hasOwn(nl.fieldGuide, key), key);
  for (const entry of entries) {
    for (const text of [
      entry.title,
      entry.meaning,
      entry.inGame,
      entry.formula,
    ]) {
      if (text) assert.ok(Object.hasOwn(nl.fieldGuide, text), text);
    }
    for (const title of entry.related) {
      assert.ok(names.has(title), title);
      assert.notEqual(title, entry.title);
      assert.ok(
        guideEntries(sectionOf(title), "").some((e) => e.title === title),
      );
    }
  }
  for (const entry of kpis) assert.ok(entry.formula, entry.title);
  for (const lang of ["nl", "en"] as const) {
    setLanguage(lang);
    const glossary = guideEntries("Glossary", "");
    assert.deepEqual(new Set(glossary), new Set([...kpis, ...terms]));
    const order = glossary.map((e) => tr(e.title));
    assert.deepEqual(
      order,
      [...order].sort((a, b) => a.localeCompare(b, lang)),
    );
    for (const entry of entries) {
      assert.equal(guideEntries("Game rules", tr(entry.title))[0], entry);
    }
    for (const source of Object.values(sources)) {
      assert.equal(new URL(source[lang][1]).protocol, "https:");
    }
  }
});

test("global search prioritises terms, abbreviations and aliases across languages", (t) => {
  t.after(() => setLanguage("en"));
  const search = (s: string) => guideEntries("KPIs", s).map((e) => e.title);
  for (const lang of ["nl", "en"] as const) {
    setLanguage(lang);
    const cor = search("  CoR  ");
    assert.equal(cor[0], "Combined ratio (COR)");
    assert.ok(
      !cor.includes("Reported losses"),
      "COR should not match recorded",
    );
    assert.equal(search("STP")[0], "Instant settlement (STP)");
    assert.equal(search("eigen risico")[0], "Deductible");
    assert.equal(search("eigen behoud")[0], "Reinsurance retention");
    assert.equal(search("schaderatio")[0], "Loss ratio");
    assert.equal(search("severity")[0], "Average claim");
    assert.equal(search("stop loss")[0], "Annual stop-loss");
    assert.equal(search("YTD")[0], "Year to date (YTD)");
    assert.ok(search("retention").includes("Renewal rate"));
    assert.ok(search("retention").includes("Reinsurance retention"));
    assert.deepEqual(search("zzzmissing"), []);
  }
});

test("the field guide opens on KPIs, follows links and returns to a search without changing the company", async (t) => {
  const w = createChartWindow();
  t.after(() => {
    w.close();
    setLanguage("en");
  });
  const { render, cleanup, fireEvent, within } =
    await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { FieldGuide } = await import("../src/features/learning/FieldGuide");
  store.restart(52);
  store.changeSpeed(0);
  const before = JSON.stringify(store.game);
  const props = {
    open: () => assert.fail("Reading should not replay Kit"),
    close: () => {},
  };
  const ui = render(createElement(FieldGuide, props));
  const article = () => within(ui.getByRole("article"));
  assert.ok(article().getByRole("heading", { name: "Combined ratio (COR)" }));
  assert.ok(article().getByRole("link", { name: "EIOPA" }));
  assert.ok(article().getByText("COR 88%"));
  const search = ui.getByRole("textbox") as HTMLInputElement;
  const find = (value: string) =>
    fireEvent.change(search, { target: { value } });
  find("eigen risico");
  assert.ok(article().getByRole("heading", { name: "Deductible" }));
  assert.ok(article().getByRole("link", { name: "NAIC" }));
  fireEvent.click(
    article().getByRole("button", { name: "Reinsurance retention" }),
  );
  assert.ok(article().getByRole("link", { name: "Munich Re" }));
  assert.equal(document.activeElement, ui.getByRole("article"));
  fireEvent.click(article().getByRole("button", { name: "Previous entry" }));
  assert.equal(search.value, "eigen risico");
  assert.ok(article().getByRole("heading", { name: "Deductible" }));
  find("zzzmissing");
  assert.ok(ui.getByText("No matches"));
  assert.equal(ui.queryByRole("article"), null);
  fireEvent.keyDown(search, { key: "Escape" });
  assert.equal(search.value, "");
  fireEvent.keyDown(search, { key: "ArrowDown" });
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  assert.ok(article().getByRole("heading", { name: "Loss ratio" }));
  setLanguage("nl");
  ui.rerender(createElement(FieldGuide, props));
  assert.ok(article().getByRole("link", { name: "Verbond van Verzekeraars" }));
  find("solvency checks");
  assert.ok(
    article().getByText(new RegExp(store.game.p.solvency + "% of lager krijg")),
  );
  assert.doesNotMatch(ui.container.textContent!, /\{\d+\}/);
  assert.ok(
    article().getByRole("cell", {
      name: "Hoger dan " + store.game.p.solvency + "%",
    }),
  );
  find("product licences");
  assert.ok(article().getByRole("cell", { name: "3.000" }));
  find("regional offices");
  assert.ok(article().getByRole("cell", { name: "120 dagen" }));
  assert.equal(JSON.stringify(store.game), before);
});
