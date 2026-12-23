import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { act } from "../src/engine/actions";
import { create, defaults, standard, world } from "../src/engine/model";
import { initiative } from "../src/engine/initiatives";
import { quotePlan } from "../src/engine/prevention";
import { republic } from "../src/engine/republic";
import { disrupt, featureProject, WAREHOUSE } from "../src/engine/systems";
import { tick } from "../src/engine/tick";
import {
  actionContext,
  analystPick,
  catalogueMatches,
  mapPlan,
  relatedCampaigns,
} from "../src/features/map/actionContext";
import type { Look } from "../src/features/map/statistics";
import { demographicData } from "../src/features/map/demographics";
import { Screen } from "../src/lib/screens";
import { setLanguage } from "../src/lib/i18n";
import { createChartWindow } from "./chartWindow";

const look: Look = {
  stat: "collision",
  mode: "year",
  t: 29,
  selected: 0,
  extra: {
    plains: true,
    tracks: false,
    hazards: true,
    book: false,
    rivals: false,
    fraudsters: false,
  },
};
test("map targeting uses the chosen layer and keeps town insights separate from province-wide decisions", () => {
  const g = create(23, defaults),
    rep = republic(g.seed);
  const town = rep.sites.find((s) => s.kind === "town" && s.area !== 0)!;
  const ctx = actionContext(g, town, { ...look, selected: town.id });
  assert.equal(ctx.area, town.area);
  assert.deepEqual(ctx.risks, ["collision"]);
  assert.ok(relatedCampaigns(ctx, 0).includes(initiative.road));
  const flood = actionContext(g, town, look, "plains");
  assert.deepEqual(flood.risks, ["flood"]);
  assert.ok(!relatedCampaigns(flood, 0).includes(initiative.road));
  assert.deepEqual(actionContext(g, town, look, "tracks").risks, ctx.risks);
  const demographic = demographicData(g.agents, rep, look.t, {
    metric: "uninsured",
    age: "25–39",
    size: 2,
    line: 3,
    mode: "concentration",
  });
  assert.equal(actionContext(g, town, { ...look, demographic }).lines[0], 3);
  assert.ok(catalogueMatches(initiative.road, "commuters"));
  try {
    setLanguage("nl");
    assert.ok(catalogueMatches(initiative.road, "OGEN op"));
  } finally {
    setLanguage("en");
  }
});

test("analysts compare eligible provincial plans without changing the book and pause during a data outage", () => {
  const g = create(23, {
    ...defaults,
    cash: 100000000,
    turnover: 0,
    rdIncident: 0,
  });
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  act(g, { kind: "product", line: 0, value: standard(g.p, 0) });
  act(g, { kind: "staff", team: 1, delta: 8 });
  for (let i = 0; i < 180; i++) tick(g);
  const ctx = actionContext(g, republic(g.seed).sites[0], look);
  assert.equal(analystPick(g, ctx, 0, 8, 1), undefined);
  act(g, { kind: "staff", team: 3, delta: 1 });
  const snapshot = JSON.stringify(g);
  const pick = analystPick(g, ctx, 0, 8, 1);
  assert.ok(pick && pick.net > 0);
  const { plan, quote } = mapPlan(g, initiative[pick.key], ctx.area, 0, 8, 1);
  assert.equal(quote.error, "");
  assert.equal(quote.saved - quote.total, pick.net);
  assert.equal(quotePlan(g, plan).total, quote.total);
  assert.equal(JSON.stringify(g), snapshot);
  disrupt(g, WAREHOUSE);
  assert.equal(analystPick(g, ctx, 0, 8, 1), undefined);
});

test("map quick actions dispatch only after confirmation and pass the same draft to Campaigns", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const store = await import("../src/stores/game");
  const { Actions } = await import("../src/features/map/Actions");
  const g = store.game;
  store.dispatch({ kind: "office", city: 0 });
  store.changeSpeed(0);
  store.dispatch({ kind: "product", line: 0, value: standard(g.p, 0) });
  const site = republic(g.seed).sites.find(
    (s) => s.kind === "town" && s.area !== 0,
  )!;
  const markers = document.body.appendChild(document.createElement("div"));
  t.after(() => markers.remove());
  const views: boolean[] = [];
  store.dispatch({ kind: "region", area: site.area, line: 0, value: 1.05 });
  const ui = render(
    createElement(Actions, {
      g,
      site,
      look: { ...look, selected: site.id },
      priceMap: {
        markers,
        sites: republic(g.seed).sites,
        show: (active: boolean) => views.push(active),
      },
      collapsed: false,
      toggle: () => {},
    }),
  );
  const click = (name: string) =>
    fireEvent.click(ui.getByRole("button", { name }));
  const change = (name: string, value: string) =>
    fireEvent.change(ui.getByLabelText(name), { target: { value } });
  assert.equal(
    ui.container.querySelectorAll('.actionRow[aria-expanded="true"]').length,
    0,
  );
  click("Launch campaign");
  assert.ok(ui.getByText("Hire an analyst for recommendations."));
  change("Search catalogue", "commuters");
  click("Eyes on the Road");
  change("Duration", "4");
  change("Budget", "2");
  assert.ok(ui.getByText("Negative"));
  assert.ok(ui.getByText("365 days"));
  assert.equal(ui.queryByText(/Savings ·/), null);
  const expected = mapPlan(g, initiative.road, site.area, 0, 4, 2).plan;
  click("Open full planner");
  assert.equal(store.screen, Screen.Campaigns);
  assert.deepEqual(store.preventionDraft, expected);
  assert.equal(g.prevention.length, 0);
  store.go(Screen.Country);
  click("Schedule campaign");
  assert.equal(g.prevention.length, 1);
  const run = g.prevention[0];
  for (const [k, v] of Object.entries(expected))
    assert.equal(run[k as keyof typeof run], v);
  change("Campaign", "road");
  assert.ok(
    (ui.getByRole("button", { name: "Schedule campaign" }) as HTMLButtonElement)
      .disabled,
  );
  click("Adjust province price");
  assert.equal(
    ui
      .getByRole("button", { name: "Set prices" })
      .parentElement!.querySelectorAll("button").length,
    1,
  );

  const before = structuredClone(g.products[0]!);
  click("Set prices");
  const sliders = () => ui.getAllByRole("slider") as HTMLInputElement[];
  assert.equal(sliders().length, world.cities.length);
  assert.equal(sliders()[site.area].value, "5");
  fireEvent.change(sliders()[0], { target: { value: "-15" } });
  click("Cancel");
  assert.deepEqual(g.products[0], before);
  click("Set prices");
  assert.equal(sliders()[0].value, "0");
  fireEvent.change(sliders()[0], { target: { value: "-10" } });
  fireEvent.change(sliders()[site.area], { target: { value: "25" } });
  assert.deepEqual(g.products[0], before);
  click("Save product");
  assert.deepEqual(g.products[0], {
    ...before,
    regions: world.cities.map((_, i) =>
      i === 0 ? 0.9 : i === site.area ? 1.25 : 1,
    ),
  });
  assert.deepEqual(views, [true, false, true, false]);
  assert.ok(ui.getByText(/Pricing saved/));
  fireEvent.click(ui.getByLabelText("Close renewal schedule"));
  click("Compare in Data room");
  click("Open Data room");
  assert.deepEqual(store.claimsFocus, { line: 0, area: site.area });
  const demographic = demographicData(g.agents, republic(g.seed), look.t, {
    metric: "age",
    age: "40–59",
    size: 2,
    line: 0,
    mode: "concentration",
  });
  const ageView = () =>
    createElement(Actions, {
      key: "age",
      g,
      site,
      look: { ...look, selected: site.id, demographic },
      collapsed: false,
      toggle: () => {},
    });
  ui.rerender(ageView());
  assert.equal(
    ui.container.querySelectorAll('.actionRow[aria-expanded="true"]').length,
    0,
  );
  click("Compare in Data room");
  click("Open Data room");
  assert.deepEqual(store.claimsFocus, { line: 0, area: site.area });
  g.rd.done[featureProject("segments").id] = g.day;
  ui.rerender(ageView());
  click("Open Data room");
  assert.deepEqual(store.claimsFocus, { line: 0, area: site.area, age: 2 });
});
