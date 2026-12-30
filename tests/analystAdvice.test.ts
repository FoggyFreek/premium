import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../src/engine/actions";
import {
  regionalAdvice,
  projectAdvice,
  studyLeads,
} from "../src/engine/analystAdvice";
import { newMonth, cellsOf, diagnose, blank } from "../src/engine/analytics";
import { groupKey, packGroups } from "../src/engine/cohorts";
import { overhead } from "../src/engine/growth";
import { create, standard, regionFactor } from "../src/engine/model";
import {
  measures,
  perils,
  perilProfile,
  segments,
  covers,
} from "../src/engine/risk";
import {
  available,
  develop,
  fraudFactors,
  gains,
  ictTeam,
  projectById,
  validBacklog,
} from "../src/engine/systems";
import { setLanguage, translator } from "../src/lib/i18n";

function sample(i: number, losses = 12750, partner = -1) {
  const month = newMonth(i);
  const cells = cellsOf(
    { line: 3, area: 0, age: 30, segment: 0, channel: 0 },
    partner,
  );
  const row = [10000, 100, 100, 0, 0, 20, losses, 8, 5000, 0, 0];
  month.groups = packGroups({ [groupKey(3, cells)]: row });
  for (const cell of cells) row.forEach((v, j) => (month.l[3]![j][cell] += v));
  const k = perils[3].indexOf("Medical");
  [20, losses, 8, 5000].forEach((v, j) => (month.k[3]![j][k] = v));
  month.c = 5000;
  return month;
}
function company() {
  const g = create(211);
  g.office = 0;
  g.teams[3].count = 1;
  g.products[3] = standard(g.p, 3);
  g.months = Array.from({ length: 12 }, (_, i) => sample(i));
  g.day = 365;
  g.month = newMonth(12);
  return g;
}

test("regional checks use sustained own-book losses and a non-compounding target", () => {
  const g = company();
  const before = structuredClone(g.months);
  const [lead] = regionalAdvice(g);
  assert.deepEqual(
    [lead.line, lead.area, lead.claims, lead.target],
    [3, 0, 240, 1.15],
  );
  assert.deepEqual(g.months, before);
  assert.equal(regionFactor(g.products[3]!, 0), 1);
  g.unlocked.push("regional-pricing");
  act(g, { kind: "region", line: 3, area: 0, value: lead.target });
  assert.deepEqual(regionalAdvice(g), []);
  act(g, { kind: "region", line: 3, area: 0, value: 1 });
  g.months = g.months.map((_, i) => sample(i, 20000, 0));
  assert.deepEqual(regionalAdvice(g), []);
  g.months = g.months.map((_, i) => sample(i, i === 11 ? 180000 : 4000));
  assert.deepEqual(regionalAdvice(g), []);
  g.months = g.months.slice(-5);
  assert.deepEqual(regionalAdvice(g), []);
  g.teams[3].count = 0;
  assert.deepEqual(projectAdvice(g), []);
  assert.deepEqual(studyLeads(g, g.months, 3), []);
});

test("analysts distinguish peril leads from expense pressure and hold back network services", () => {
  const g = company();
  const [lead] = studyLeads(g, g.months, -1);
  assert.deepEqual(lead.focus, {
    ...blank(3),
    peril: perils[3].indexOf("Medical"),
  });
  const finding = diagnose(
    g,
    {
      id: 1,
      focus: lead.focus,
      metric: "loss",
      from: 0,
      to: 11,
      day: g.day,
      due: g.day,
      done: true,
    },
    false,
    false,
  );
  assert.ok(finding.measures.includes("travel-referral"));
  assert.ok(!finding.measures.includes("travel-sports"));
  assert.ok(!finding.measures.includes("travel-network"));
  g.unlocked = measures
    .filter((m) => m.line === 3 && !m.project)
    .map((m) => m.id);
  assert.deepEqual(studyLeads(g, g.months, -1), []);
  assert.ok(!projectAdvice(g).some((a) => a.reason === "costs"));
  g.months = g.months.map((_, i) => sample(i, 6500));
  assert.equal(projectAdvice(g)[0].project.id, "stp");
  g.insights = 2;
  assert.equal(projectAdvice(g)[0].project.id, "batch");
  g.rd.backlog = ["batch"];
  assert.ok(!projectAdvice(g).some((a) => a.project.id === "batch"));
});

test("specialist ICT requires discoveries and prerequisites, then delivery and opt-in", (t) => {
  const g = company();
  g.teams[ictTeam].count = 10;
  g.teams[ictTeam].skill = 4;
  g.p.rdIncident = -1;
  const ids = ["batch", "duplicate", "providers"];
  const order = (projects: string[]) => act(g, { kind: "backlog", projects });
  g.insights = 1;
  order(["stp", "mart", "batch"]);
  assert.deepEqual(g.rd.backlog, []);
  g.insights = 2;
  assert.equal(validBacklog(g, ["stp", "mart", "batch"]), true);
  assert.equal(validBacklog(g, ["batch"]), false);
  g.rd.done = { stp: 0, mart: 0, segments: 0, databank: 0 };
  for (const [i, id] of ids.entries()) {
    const project = projectById(id)!;
    g.insights = 2 * i + 1;
    assert.equal(available(g, project), false);
    assert.equal(validBacklog(g, [id]), false);
    g.insights++;
    assert.equal(available(g, project), true);
  }
  const add = () =>
    act(g, {
      kind: "product",
      line: 3,
      value: { ...g.products[3]!, measures: ["travel-network"] },
    });
  add();
  assert.ok(!g.products[3]?.measures?.length);
  const admin = overhead(g),
    fraud = fraudFactors(g);
  order(ids);
  for (let i = 0; i < 365 && g.rd.done.providers === undefined; i++) {
    g.day++;
    develop(g);
  }
  assert.ok(g.rd.done.providers);
  assert.equal(overhead(g), admin * 0.8);
  assert.ok(Math.abs(fraud.deter - fraudFactors(g).deter - 0.18) < 1e-8);
  assert.ok(Math.abs(fraud.flags - fraudFactors(g).flags - 0.1) < 1e-8);
  assert.equal(g.insights, 6);
  assert.deepEqual(g.unlocked.sort(), [
    "car-repairs",
    "home-drying",
    "travel-network",
  ]);
  assert.ok(!g.products[3]?.measures?.length);
  add();
  assert.deepEqual(g.products[3]?.measures, ["travel-network"]);
  t.after(() => setLanguage("en"));
  setLanguage("nl");
  const tr = translator("research");
  assert.match(tr(gains(g, projectById("batch")!)[0]), /20% algemene kosten/);
  assert.match(tr(gains(g, projectById("providers")!)[0]), /serviceopties/);
});

test("each new term changes only its advertised peril and every line gets frequency and severity controls", () => {
  const added = measures.slice(
    measures.findIndex((m) => m.id === "car-brakes"),
  );
  for (const [line, names] of perils.entries()) {
    const terms = added.filter((m) => m.line === line && !m.exclude);
    assert.ok(terms.some((m) => m.freq < 1));
    assert.ok(terms.some((m) => m.sev < 1));

    for (const m of terms) {
      assert.ok(names.includes(m.peril), m.id);
      for (const segment of segments[line].keys()) {
        const base = perilProfile(null, line, segment);
        const x = perilProfile({ measures: [m.id] }, line, segment);
        const applies = covers(m, line, segment);
        names.forEach((name, k) => {
          assert.equal(
            x.weights[k],
            base.weights[k] * (applies && name === m.peril ? m.freq : 1),
            m.id,
          );
          assert.equal(
            x.sev[k],
            base.sev[k] * (applies && name === m.peril ? m.sev : 1),
            m.id,
          );
        });
      }
    }
  }
});
