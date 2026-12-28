import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { createChartWindow } from "./chartWindow";
import { create } from "../src/engine/model";
import { defaultPlan, plannedRun, quotePlan } from "../src/engine/prevention";
import { countryStatistics, recordAwareness } from "../src/engine/awareness";
import { HISTORY } from "../src/engine/republic";
import { setLanguage } from "../src/lib/i18n";

test("campaign history replaces the province and capital panels for active and fading effects", async (t) => {
  const window = createChartWindow();
  t.after(() => window.close());
  t.after(() => setLanguage("en"));
  const { render, fireEvent, cleanup } = await import("@testing-library/react");
  t.after(cleanup);
  const { game } = await import("../src/stores/game");
  const { Prevention } = await import("../src/features/prevention/Prevention");
  const { SitePanel } = await import("../src/features/map/SitePanel");
  Object.assign(game, create(23));
  const add = (key: string, area: number, strength: number) => {
    const plan = { ...defaultPlan(game, key), area };
    const run = {
      ...plannedRun(game, plan, quotePlan(game, plan)),
      launched: true,
      finished: true,
      peak: 0.8,
      strength,
    };
    game.prevention.push(run);
    return run;
  };
  add("call", -1, 0.4);
  add("healthy", 0, 0.2);
  add("here", 1, 0.1).stopped = true;
  add("warning", 2, 0.6);
  add("travelBrief", 3, 0.32);
  add("road", -1, 0.8).finished = false;
  add("lose", 0, 0);
  add("discover", -1, 0).launched = false;
  for (game.day = 1; game.day <= 365; game.day++) recordAwareness(game);
  game.period = 1;
  recordAwareness(game);

  const rep = countryStatistics(game);
  for (const whole of [true, false]) {
    const panel = render(
      createElement(SitePanel, {
        g: game,
        rep,
        site: rep.sites[0],
        whole,
        t: HISTORY,
        pub: HISTORY + 1,
        stat: "population",
        mode: "year",
        onClose() {},
      }),
    );
    assert.doesNotMatch(
      panel.container.textContent!,
      /Call Before You Pay|Eyes on the Road|of peak|awareness/i,
    );
    assert.ok(panel.container.querySelector(".regionalPricing"));
    panel.unmount();
  }

  setLanguage("nl");
  const ui = render(createElement(Prevention));
  fireEvent.click(ui.getByRole("button", { name: "Historie" }));
  const table = ui.getByRole("table", {
    name: "Huidige effecten per provincie",
  });
  assert.ok(ui.getByText("% van piek"));
  assert.deepEqual(
    Array.from(table.querySelectorAll("thead th"), (th) => th.textContent),
    [
      "Campagne",
      "Status",
      "District Aurel",
      "Brennick",
      "Highfold",
      "Kust van Saltmere",
    ],
  );
  const rows = Array.from(table.querySelectorAll("tbody tr"), (row) => [
    row.querySelector("th")!.firstChild!.textContent,
    ...Array.from(row.querySelectorAll("td"), (td) => td.textContent),
  ]);
  assert.deepEqual(rows, [
    ["Ogen op de weg", "Actief", "100%", "100%", "100%", "100%"],
    ["Vertrekinformatie", "Neemt af", "—", "—", "—", "40%"],
    ["Vroeg alarm redt woningen", "Neemt af", "—", "—", "75%", "—"],
    ["Wij zijn er als het telt", "Neemt af", "—", "13%", "—", "—"],
    ["Gezond op vakantie", "Neemt af", "25%", "—", "—", "—"],
    ["Bel voordat je betaalt", "Neemt af", "50%", "50%", "50%", "50%"],
  ]);
  setLanguage("en");
  ui.rerender(createElement(Prevention));
  assert.ok(ui.getByRole("table", { name: "Current effects by province" }));
  assert.match(table.textContent!, /Call Before You Pay.*Fading/);
  assert.equal(ui.container.querySelector("details"), null);
  const awareness = ui.getByRole("table", {
    name: "Public awareness by province",
  });
  const toggle = (name: string) =>
    fireEvent.click(ui.getByRole("button", { name }));
  for (const [area, name] of [
    "Aurel District",
    "Brennick",
    "Highfold",
    "Saltmere Coast",
  ].entries()) {
    toggle(name);
    assert.ok(ui.getByRole("button", { name, pressed: true }));
    assert.equal(table.querySelectorAll("thead th").length, 3);
    assert.equal(table.querySelectorAll("tbody tr").length, 3);
    assert.match(table.textContent!, /Eyes on the Road/);
    assert.match(table.textContent!, /Call Before You Pay/);
    assert.ok(
      table.textContent!.includes(
        [
          "Healthy Holidays",
          "We're Here When It Matters",
          "Early Warning Saves Homes",
          "Departure Briefing",
        ][area],
      ),
    );
    assert.deepEqual(
      new Set(
        Array.from(
          awareness.querySelectorAll("tbody th"),
          (el) => el.textContent,
        ),
      ),
      new Set([name]),
    );
  }
  toggle("Saltmere Coast");
  assert.ok(ui.getByRole("button", { name: "All provinces", pressed: true }));
  assert.equal(table.querySelectorAll("tbody tr").length, 6);
  assert.equal(ui.queryByRole("table", { name: "Published incidents" }), null);
  fireEvent.change(ui.getByLabelText("Year of public awareness campaigns"), {
    target: { value: String(HISTORY) },
  });
  const incidents = ui.getByRole("table", { name: "Published incidents" });
  assert.match(incidents.textContent!, /Fewer cases.*With ads.*Without ads/);
  toggle("Brennick");
  assert.ok(incidents.textContent!.includes("Brennick"));
  assert.ok(!incidents.textContent!.includes("Saltmere Coast"));
  assert.equal(ui.container.querySelector("details"), null);
});
