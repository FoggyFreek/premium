import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { startCompany, rankedSeed } from "../src/engine/campaign";
import { wordOfMouth } from "../src/engine/conduct";
import { act } from "../src/engine/actions";
import { auditCompany } from "../src/engine/regulation";
import { setLanguage, translator } from "../src/lib/i18n";
import { createChartWindow } from "./chartWindow";

test("the Daily Paper labels rumours separately from audit facts in both languages", async (t) => {
  const window = createChartWindow();
  t.after(() => {
    setLanguage("en");
    window.close();
  });
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { DailyPaper } = await import("../src/features/news/DailyPaper");
  const g = startCompany(
    { years: 3, mode: "ranked", name: "Atlas" },
    rankedSeed(3),
    "demo",
  );
  act(g, { kind: "office", city: 3 });
  store.visitCompany(g, new Set());
  g.day = 3;
  wordOfMouth(g, "refusal");
  assert.ok(store.newsDue(g));
  assert.equal(store.paperContent(g).regulator, undefined);
  const paper = render(createElement(DailyPaper));
  paper.getByText("Rumour mill");
  paper.getByText("Unconfirmed");
  paper.getByText(/Readers claim Atlas/);
  assert.equal(paper.queryByText("Formal warning"), null);
  g.complaints = 100;
  auditCompany(g, "daily");
  setLanguage("nl");
  paper.rerender(createElement(DailyPaper));
  paper.getByText("Onbevestigd");
  paper.getByText("Geruchtencircuit");
  paper.getByText(/Lezers beweren dat Atlas/);
  paper.getByText("Officiële waarschuwing");
  paper.getByText("Boete");
  const archive = translator("news")(
    g.newsArchive.find((n) => n.headline.startsWith("Rumour mill"))!.headline,
  );
  assert.match(archive, /Geruchtencircuit.*Terechte claims/);
  fireEvent.click(paper.getByText("Compliance bekijken"));
  assert.equal(store.underwritingView, "Compliance");
  assert.equal(store.newsDue(g), false);
  assert.equal(store.paperContent(g).rumour, undefined);
});
