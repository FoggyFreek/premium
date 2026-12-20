import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { create } from "../src/engine/model";
import { countryStatistics } from "../src/engine/awareness";
import { published } from "../src/engine/republic";
import {
  concentration,
  demographicData,
  siteColour,
  smallSample,
  type DemographicFilter,
} from "../src/features/map/demographics";
import { weightedField } from "../src/features/map/heatmap";
import { createChartWindow } from "./chartWindow";

const g = create(42);
const rep = countryStatistics(g);
const t = published(g.period) - 1;
const filter: DemographicFilter = {
  metric: "population",
  mode: "density",
  age: "25–39",
  size: 2,
  line: 0,
};

test("population uses the published census and each settlement's parent province", () => {
  const data = demographicData([], rep, t, filter);
  for (const s of rep.sites) {
    assert.equal(data.sites[s.id].amount, rep.popAt(s.id, t));
    assert.equal(data.sites[s.id].sample, data.provinces[s.area].amount);
  }
  assert.ok(
    Math.abs(data.provinces.reduce((sum, p) => sum + concentration(p), 0) - 1) <
      1e-10,
  );
  const isolated = { ...rep.sites[0], x: 200, y: 300 };
  const field = weightedField(
    { ...rep, sites: [isolated] },
    (id) => data.sites[id].amount,
  );
  assert.equal(field.values[300 * 1200 + 200], Math.fround(rep.popAt(0, t)));
});

test("samples pool households before averaging, independent of policy counts and the selected mode", () => {
  const other = rep.sites.find((s) => s.area === 0 && s.id !== 0)!.id;
  const agents = [24, 25, 39, 40].map((age, i) => ({
    ...g.agents[i],
    age,
    count: i === 0 ? 900 : 0,
    income: i === 0 ? 60000 : 20000,
    household: i === 1 ? 2 : 1,
    site: i === 0 ? 0 : other,
  }));
  const before = structuredClone(agents);
  for (const mode of ["density", "concentration"] as const) {
    const data = (metric: DemographicFilter["metric"]) =>
      demographicData(agents, rep, t, { ...filter, metric, mode });
    assert.equal(concentration(data("income").provinces[0]), 30000);
    assert.equal(data("income").national.amount, 120000);
    assert.deepEqual(data("age").provinces[0], { amount: 2, sample: 4 });
    assert.deepEqual(data("size").sites[other], { amount: 1, sample: 3 });
    assert.equal(concentration(data("size").sites[0]), 0);
    assert.equal(siteColour(data("size"), 1), null);
  }
  assert.deepEqual(agents, before);
});

test("uninsured potential counts only eligible main products, separating no sample from no opportunity", () => {
  const agents = [-1, 0, 1, 2, -1, -1].map((owner, i) => ({
    ...g.agents[i],
    owner,
    line: i === 4 ? 1 : 0,
    owns: [i !== 5, true],
    site: i === 3 ? 1 : 0,
  }));
  const market = () =>
    demographicData(agents, rep, t, { ...filter, metric: "uninsured" });
  const data = market();
  assert.deepEqual(data.national, { amount: 1, sample: 4 });
  assert.equal(concentration(data.sites[0]), 1 / 3);
  assert.ok(smallSample(data.sites[0].sample));
  assert.equal(concentration(data.sites[1]), 0);
  assert.ok(siteColour(data, 1));
  assert.equal(siteColour(data, 2), null);
  agents[0].owner = 0;
  assert.equal(market().national.amount, 0);
});

test("demographics switch all five views, update local details and restore the historical timeline", async (t) => {
  const w = createChartWindow();
  t.after(() => w.close());
  Object.assign(globalThis, {
    Path2D: class {
      lineTo() {}
      closePath() {}
    },
  });
  Object.assign(w.document, { fonts: { load: () => new Promise(() => {}) } });
  Object.assign(w, { innerWidth: 1440, matchMedia: () => new w.EventTarget() });
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  t.after(cleanup);
  const { Country } = await import("../src/features/map/Country");
  const ui = render(createElement(Country));
  const button = (name: string) => ui.getByRole("button", { name });
  fireEvent.click(button("1999"));
  fireEvent.click(button("Trend"));
  fireEvent.click(button("Demographics"));
  fireEvent.click(ui.container.querySelector(".site.town")!);
  const select = (name: string, value: string) =>
    fireEvent.change(ui.getByRole("combobox", { name }), { target: { value } });
  const details = () => ui.container.querySelector(".siteReading")!.textContent;
  assert.match(details(), /Share of province/);
  fireEvent.click(button("Concentration"));
  for (const metric of ["population", "income", "age", "size", "uninsured"]) {
    select("Demographics", metric);
    assert.ok(ui.container.querySelector(".shareKey"));
    fireEvent.click(button("Density"));
    assert.ok(!ui.container.querySelector(".shareKey"));
    if (metric === "age") {
      select("Age range", "3");
      assert.match(details(), /60\+/);
    }
    if (metric === "size") {
      select("People", "4");
      assert.match(details(), /5 people/);
    }
    if (metric === "uninsured") {
      select("Product", "3");
      assert.match(details(), /Uninsured · Travel/);
    }
    fireEvent.click(button("Concentration"));
  }
  fireEvent.click(button("Return to timeline"));
  assert.equal(button("Trend").getAttribute("aria-pressed"), "true");
  assert.equal(button("1999").getAttribute("aria-pressed"), "true");
});
