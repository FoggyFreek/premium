import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { create } from "../src/engine/model";
import { HISTORY, familyIndex, republic, unitsFor, yearLabel, type Republic } from "../src/engine/republic";
import { forecast, investigateEra, portfolioExposure, publicEras } from "../src/engine/eraResearch";
import { createChartWindow } from "./chartWindow";

function fixture() {
  const g = create(4271);
  const base = republic(g.seed);
  const active = {
    ...base.eras[0],
    start: 17,
    publicAt: 19,
    end: HISTORY + 6,
    name: "Reported era",
    families: ["theft", "fraud"] as Republic["eras"][number]["families"],
  };
  const rep = {
    ...base,
    eras: [
      active,
      { ...active, name: "Starts today", start: HISTORY - 1, publicAt: HISTORY },
      { ...active, name: "Hidden era", start: HISTORY, publicAt: HISTORY + 1 },
    ],
    regionalEvents: [
      { ...base.regionalEvents[0], t: HISTORY, title: "Today's bulletin" },
      { ...base.regionalEvents[0], t: HISTORY + 1, title: "Hidden bulletin" },
    ],
  };
  return { g, rep };
}

test("the archive dates reports by publication and withholds hidden durations and locked statistics", () => {
  const { g, rep } = fixture();
  assert.deepEqual(publicEras(rep, g), [
    {
      name: "Reported era",
      description: rep.eras[0].description,
      families: ["theft"],
      start: 19,
      end: null,
    },
  ]);
  g.day = 1;
  assert.deepEqual(
    publicEras(rep, g).map((e) => e.name),
    ["Starts today", "Reported era"],
  );
  g.teams[3].count = 1;
  assert.ok(publicEras(rep, g)[0].families.includes("fraud"));
  g.period = 6;
  g.day = 6 * 365 + 1;
  assert.equal(publicEras(rep, g)[0].end, HISTORY + 6);
});

test("analysts use completed years only, including when revisiting an earlier date", () => {
  const { g, rep } = fixture();
  let cutoff = HISTORY;
  function guard<T extends object>(row: T) {
    return new Proxy(row, {
      get(target, key) {
        if (typeof key === "string" && Number(key) >= cutoff) assert.fail("Unpublished year read " + key);
        return Reflect.get(target, key);
      },
    });
  }
  const safe = {
    ...rep,
    economy: guard(rep.economy),
    counts: rep.counts.map((rows) => rows.map(guard)),
    get traits(): never {
      throw Error("Hidden traits read");
    },
    get expected(): never {
      throw Error("Latent risk read");
    },
  };
  const investigate = () => investigateEra(safe, g, "theft", 1, cutoff + 8);
  assert.equal(investigate(), null);
  Object.assign(g.teams[3], { count: 1, skill: 2 });
  assert.equal(investigate()?.experienced, false);
  g.teams[3].skill = 3;
  assert.equal(investigate()?.experienced, true);
  assert.equal(investigate()?.lead, null);
  g.teams[3].skill = 4;
  assert.equal(investigate()?.lead?.name, "Reported era");
  assert.equal(investigate()?.forecast, null);
  g.rd.done.radar = 1;
  assert.equal(investigate()?.forecast?.trials, HISTORY - 6);
  cutoff = 19;
  const past = investigateEra(safe, g, "theft", -1, cutoff - 1);
  assert.equal(past?.lead, null);
  assert.equal(past?.forecast?.trials, cutoff - 6);
  assert.equal(forecast(Array(30).fill(0)), null);
});

test("portfolio leads count grouped policies once and use current premiums in the selected region", () => {
  const { g } = fixture();
  assert.equal(portfolioExposure(g, "theft", -1).count, 0);
  g.book = [0, 1, 2];
  Object.assign(g.agents[0], { area: 0, line: 2, count: 8, premium: 70 });
  Object.assign(g.agents[1], { area: 1, line: 0, count: 3, premium: 250 });
  Object.assign(g.agents[2], { area: 0, line: 5, count: 10, premium: 110 });
  const local = portfolioExposure(g, "theft", 0);
  assert.equal(local.total, 18);
  assert.equal(local.count, 8);
  assert.equal(local.annual, 560);
  assert.deepEqual(local.regions, [8, 3, 0, 0]);
  assert.equal(local.lines[0].line, 2);
  assert.equal(portfolioExposure(g, "theft", -1).annual, 1310);
  assert.equal(portfolioExposure(g, "fraud", -1).count, 21);
  assert.equal(portfolioExposure(g, "population", 1).count, 3);
  assert.equal(portfolioExposure(g, "storm", 0).count, 10);
});

test("senior analysts distinguish a sustained rise from a single spike", () => {
  const { g, rep } = fixture();
  Object.assign(g.teams[3], { count: 1, skill: 4 });
  const alerts = (elevatedYears: number) => {
    const f = familyIndex.theft;
    const counts = rep.counts.slice();
    counts[f] = rep.sites.map((s) =>
      Float64Array.from({ length: HISTORY }, (_, t) =>
        Math.round(unitsFor(rep, f, s.id, t) * (t < HISTORY - elevatedYears ? 0.01 : 0.03)),
      ),
    );
    return investigateEra({ ...rep, counts }, g, "theft", -1, HISTORY - 1)?.elevated;
  };
  assert.equal(alerts(1), false);
  assert.equal(alerts(2), true);
  g.teams[3].skill = 3;
  assert.equal(alerts(2), false);
});

test("history on the map supports regional investigations and day-one news without showing future headlines", async (ctx) => {
  const win = createChartWindow();
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  const { Timeline } = await import("../src/features/map/Timeline");
  ctx.after(() => {
    cleanup();
    win.close();
  });
  const { rep, g } = fixture();
  let stat = "",
    picked: number | null = null;
  const view = () =>
    createElement(Timeline, {
      g,
      rep,
      pub: HISTORY,
      stat: "theft",
      t: HISTORY - 1,
      area: -1,
      mode: "year",
      setStat(s) {
        stat = s;
      },
      setPick(t) {
        picked = t;
      },
      setMode() {},
    });
  const ui = render(view());
  fireEvent.click(ui.getByRole("button", { name: "History" }));
  assert.ok(ui.getByRole("heading", { name: "National Archives" }));
  assert.ok(ui.getByRole("heading", { name: "Reported era" }));
  assert.equal(ui.queryByText(/Today's bulletin/), null);
  assert.equal(ui.queryByRole("option", { name: "Insurance fraud cases" }), null);
  assert.ok(ui.getByText(/Hire an analyst/));
  assert.equal(ui.queryByText("Compare regions"), null);
  Object.assign(g.teams[3], { count: 1, skill: 2 });
  ui.rerender(view());
  fireEvent.click(ui.getByText("Compare regions"));
  const district = ui.getByRole("button", { name: "Aurel District" });
  assert.match(district.closest("tr")!.textContent!, /46.89.*65.21.*39.1%/);
  fireEvent.click(district);
  assert.equal((ui.getByLabelText("History region") as HTMLSelectElement).value, "0");
  assert.match(ui.container.querySelector(".eraStudy")!.textContent!, /46.89 → 65.21/);
  fireEvent.click(ui.getByText(/Inspect portfolio exposure/));
  assert.ok(ui.getByText(/No active policies here yet/));
  fireEvent.click(ui.getByRole("button", { name: "Check the trend through 2023" }));
  assert.equal(picked, HISTORY - 2);
  assert.equal(ui.queryByText(/Compare related statistics/), null);
  fireEvent.click(ui.getByRole("button", { name: "National" }));
  g.teams[3].count = 0;
  // Switching stories from an unrelated chart picks the first unlocked series.
  ui.rerender(createElement(Timeline, { ...view().props, stat: "flood" }));
  fireEvent.click(ui.getByRole("button", { name: /Reported era/ }));
  assert.equal(stat, "theft");
  fireEvent.click(ui.getByRole("button", { name: /All eras/ }));
  g.day = 1;
  Object.assign(g.teams[3], { count: 1, skill: 4 });
  g.rd.done.radar = 1;
  ui.rerender(view());
  assert.ok(ui.getByText(/Today's bulletin/));
  assert.doesNotMatch(ui.container.textContent!, /Hidden era|Hidden bulletin|2030|2031/);
  assert.ok(ui.getByText("Outlook for " + yearLabel(HISTORY)));
  assert.ok(ui.getByRole("heading", { name: "Starts today" }));
  assert.ok(ui.getByText("Annual figures pending"));
  fireEvent.click(ui.getByText(/Compare related statistics/));
  fireEvent.click(ui.getByRole("button", { name: "Insurance fraud cases" }));
  assert.equal(stat, "fraud");
  fireEvent.click(ui.getByRole("button", { name: /Review pre-era figures/ }));
  assert.equal(picked, 18);
  fireEvent.click(ui.getByRole("button", { name: /Reported era/ }));
  assert.ok(ui.getByRole("heading", { name: "Reported era" }));
  fireEvent.click(ui.getByRole("button", { name: "Fraud" }));
  assert.equal(stat, "fraud");
  fireEvent.click(ui.getByRole("button", { name: /All eras/ }));
  assert.ok(ui.getByRole("heading", { name: "Starts today" }));
  fireEvent.change(ui.getByLabelText("History region"), { target: { value: "2" } });
  assert.ok(ui.getByText(/Leading sectors/));
  fireEvent.change(ui.getByLabelText("History statistic"), { target: { value: "collision" } });
  assert.equal(stat, "collision");
  fireEvent.click(ui.getByRole("button", { name: /^2002 ·/ }));
  assert.equal(picked, 7);
  fireEvent.click(ui.getByRole("button", { name: "Close history" }));
  assert.equal(ui.queryByLabelText("Valdorian history"), null);
});
