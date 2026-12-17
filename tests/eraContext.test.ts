import test from "node:test";
import assert from "node:assert/strict";
import { createElement, useState } from "react";
import { create } from "../src/engine/model";
import { nationalHistory } from "../src/engine/eras";
import { eraEvidence, interpretations, sensitivity, soleRegion } from "../src/engine/eraContext";
import { publicEras } from "../src/engine/eraResearch";
import { familyIndex, HISTORY, republic, unitsFor, type Family, type Republic } from "../src/engine/republic";
import { createChartWindow } from "./chartWindow";

test("cautions use both periods and avoid regional claims when a comparison is missing", () => {
  assert.deepEqual(sensitivity([2, 2, 2], [6, 0, 2]), { offset: 0, change: -50 });
  assert.equal(sensitivity([10, 10, 10], [14]), null);
  assert.equal(sensitivity([0, 0], [1, 1]), null);
  assert.equal(sensitivity([10, 10, 25], [12, 12])?.offset, -1);
  assert.equal(sensitivity([10, 10, 10], [11, 12, 13]), null);
  assert.equal(soleRegion(2, [{ change: null }, { change: 3 }]), null);
  assert.equal(soleRegion(2, [{ change: 0.01 }, { change: 3 }]), null);
  assert.equal(soleRegion(-2, [{ change: 4 }, { change: -3 }])?.change, -3);
});

test("all national eras have an interpretation and a hypothesis about a public indicator", () => {
  const seen = new Set<string>();
  for (const { name, families } of nationalHistory(42, 1000).eras) {
    seen.add(name);
    const text = interpretations[name];
    assert.ok(text?.reason && text.question, name);
    assert.ok(
      families.some((f) => text.hypothesis[f]),
      name,
    );
    for (const f of Object.keys(text.hypothesis)) assert.ok(families.includes(f as Family), name);
  }
  assert.deepEqual(seen, new Set(Object.keys(interpretations)));
  for (const name of ["Loss of trust", "Compensation boom", "Digital claims", "Fraud inquiry"])
    assert.ok(interpretations[name].bias);
});

test("a junior analyst explains reporting bias, tests competing evidence and follows a finished era", async (ctx) => {
  const win = createChartWindow();
  const { render, cleanup, fireEvent } = await import("@testing-library/react");
  const { HistoryArchive } = await import("../src/features/map/HistoryArchive");
  ctx.after(() => {
    cleanup();
    win.close();
  });
  const g = create(4271);
  Object.assign(g.teams[3], { count: 1, skill: 2 });
  const base = republic(g.seed);
  const counts = base.counts.slice();
  const f = familyIndex.fraud;
  counts[f] = base.sites.map((s) =>
    Float64Array.from(
      { length: HISTORY },
      (_, t) => unitsFor(base, f, s.id, t) * (t < 13 ? 0.002 : t < 16 ? 0.001 : 0.003),
    ),
  );
  const rep: Republic = {
    ...base,
    counts,
    eras: [
      {
        ...base.eras[0],
        name: "Loss of trust",
        start: 12,
        publicAt: 13,
        end: 16,
        families: ["fraud", "propertyDamage", "crime"],
      },
      {
        ...base.eras[1],
        name: "Fraud inquiry",
        start: 10,
        publicAt: 11,
        end: 15,
        families: ["fraud", "crime"],
      },
    ],
  };
  const eras = publicEras(rep, g);
  const evidence = eraEvidence(rep, eras[0], "fraud", -1, 15);
  assert.equal(evidence.after, null);
  assert.equal(evidence.change?.toFixed(1), "-50.0");
  assert.equal(eraEvidence(rep, eras[0], "fraud", 0, 12).during, null);
  function Archive() {
    const [stat, setStat] = useState<Family | "population">("fraud");
    const [t, setT] = useState(15);
    return createElement(HistoryArchive, {
      g,
      rep,
      eras,
      stat,
      setStat,
      t,
      pub: HISTORY,
      initialArea: -1,
      setPick: (year) => setT(year ?? HISTORY - 1),
      close() {},
    });
  }
  const ui = render(createElement(Archive));
  const briefing = () => ui.getByLabelText("Historical interpretation").textContent!;
  assert.match(briefing(), /Potential reporting bias/);
  assert.match(briefing(), /-50.0%.*2005–2007 vs 2008–2010.*2.00 → 1.00/);
  assert.doesNotMatch(briefing(), /direction fits/);
  assert.doesNotMatch(briefing(), /After the era,/);
  fireEvent.click(ui.getByRole("button", { name: /Investigate recorded crime/ }));
  assert.equal((ui.getByLabelText("History statistic") as HTMLSelectElement).value, "crime");
  fireEvent.click(ui.getByRole("button", { name: /Investigate insurance fraud/ }));
  fireEvent.click(ui.getByRole("button", { name: /Check what happened afterward/ }));
  assert.match(briefing(), /After the era, insurance fraud cases averaged 3.00/);
  fireEvent.click(ui.getByRole("button", { name: "Return to the era" }));
  assert.doesNotMatch(briefing(), /After the era,/);
  for (const row of counts[f]) for (let i = 13; i < 16; i++) row[i] *= 4;
  ui.rerender(createElement(Archive));
  assert.match(briefing(), /against the expected decline/);
  assert.match(briefing(), /Better detection/);
  fireEvent.click(ui.getByText(/Explore overlapping eras/));
  fireEvent.click(ui.getByRole("button", { name: /Open Fraud inquiry/ }));
  assert.match(briefing(), /^Fraud inquiry/);
});
