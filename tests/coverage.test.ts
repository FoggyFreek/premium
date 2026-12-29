import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import LZ from "lz-string";
import {
  create,
  quote,
  inHouseReserve,
  type Claim,
  type Game,
} from "../src/engine/model";
import { act, resolveReview } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { modulePeriod } from "../src/engine/moduleBook";
import { closeMonth } from "../src/engine/analytics";
import {
  schedule,
  settleLoss,
  selectTerms,
  validSchedule,
  catalogue,
  moduleOf,
} from "../src/engine/coverage";
import { opportunity } from "../src/engine/underwriting";
import { serializeGame, deserializeGame } from "../src/stores/save";
import { changeReserve } from "../src/engine/performance";
import {
  assessment,
  solution,
  sample,
  defaultRuling,
} from "../src/engine/assessment";
import { caseModifier } from "../src/engine/interviewImpact";
import { productResearch } from "../src/engine/productResearch";
import { replay } from "../src/engine/replay";
import { archive, snapshot } from "../src/stores/archive";
import { startCompany } from "../src/engine/campaign";

test("module margin trends compare equal periods including the live month", () => {
  const g = create(537);
  const row = {
    line: 2,
    segment: 0,
    id: "p0",
    active: 1,
    annual: 0,
    rate: 0,
    expected: 0,
    days: 0,
    earned: 0,
    reports: 0,
    limited: 0,
    paid: 0,
  };
  g.moduleRows["2/0/p0"] = row;
  const trend = (from: number) => modulePeriod(g, 2, from)!.rows[0].trend;
  row.earned = 100;
  closeMonth(g, 1);
  row.paid += 200;
  closeMonth(g, 2);
  closeMonth(g, 3);
  row.paid += 50;
  assert.equal(trend(2), 50);
  assert.equal(trend(1), null);
  assert.equal(trend(0), null);
  closeMonth(g, 4);
  row.earned += 100;
  assert.equal(trend(4), 300);
  closeMonth(g, 5);
  row.earned += 75;
  assert.equal(trend(5), -25);
  closeMonth(g, 6);
  closeMonth(g, 7);
  assert.equal(trend(7), null);
});

function start() {
  const g = create(537);
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  return g;
}
function advance(g: Game, n: number) {
  while (n-- > 0) tick(g);
}
test("issuance locks rider, tariff and limits across edits, including manual quotes and renewal", () => {
  const g = start(),
    x = schedule(g.p, 3);
  act(g, { kind: "staff", team: 1, delta: 3 });
  x.base = 78;
  x.modules[2].mode = "optional";
  x.modules[2].price = 8;
  act(g, { kind: "product", line: 3, value: x });
  g.rules.reviewAll = 1;
  advance(g, 5);
  const q = g.desk.pending[0];
  assert.ok(q);
  const next = structuredClone(x);
  next.base = 86;
  next.modules[0].limit = 16000;
  g.unlocked.push("regional-pricing");
  next.regions = [1.05, 1, 1, 1];
  act(g, { kind: "product", line: 3, value: next });
  act(g, { kind: "decide", id: q.id, accept: true });
  assert.equal(g.contracts[q.agent].modules?.[0].limit, 25000);
  assert.equal(g.agents[q.agent].premium, q.premium);
  g.rules.reviewAll = 0;
  advance(g, 64);
  const newly = g.book.filter((id) => id !== q.agent);
  assert.ok(newly.length > 10);
  for (const id of newly) {
    const a = g.agents[id],
      terms = g.contracts[id];
    assert.equal(terms.base, 86);
    assert.equal(terms.modules?.[0].limit, 16000);
    assert.equal(a.premium, quote(g.p, terms, { ...a, history: 0 }));
  }
  assert.ok(
    newly.some((id) =>
      g.contracts[id].modules!.some((m) => m.mode === "optional"),
    ),
  );
  assert.ok(newly.some((id) => g.contracts[id].modules!.length === 2));
  const third = structuredClone(next);
  third.base = 74;
  third.modules[0].limit = 22000;
  act(g, { kind: "product", line: 3, value: third });
  assert.equal(g.contracts[newly[0]].base, 86);
  advance(g, 365);
  const renewed = newly.filter(
    (id) => g.contracts[id] && g.agents[id].renewed > 365,
  );
  assert.ok(renewed.length);
  for (const id of renewed) {
    assert.equal(g.contracts[id].base, 74);
    assert.equal(g.contracts[id].modules?.[0].limit, 22000);
  }
  const raw = serializeGame(g);
  for (const data of [raw, "lz:" + LZ.compressToUTF16(raw)])
    assert.deepEqual(deserializeGame(data).contracts, g.contracts);
});
test("cover validation, sublimits, excess, omitted perils and pure forecasts", () => {
  const g = start(),
    x = schedule(g.p, 3);
  const a = g.agents.find((a) => a.line === 3)!;
  const before = g.rng;
  assert.equal(settleLoss(x, 3, 2, 1300, "phone"), 450);
  assert.equal(settleLoss(x, 3, 2, 20, "phone"), 0);
  const full = opportunity(g, 3, x);
  x.modules.pop();
  assert.equal(settleLoss(x, 3, 2, 1300, "phone"), 0);
  assert.ok(opportunity(g, 3, x).expectedPolicies < full.expectedPolicies);
  x.modules.push(x.modules[0]);
  assert.equal(validSchedule(3, x), false);
  act(g, { kind: "product", line: 3, value: x });
  assert.equal(g.products[3], null);
  assert.equal(g.rng, before);
  assert.ok(selectTerms(g.p, schedule(g.p, 3), a));
});

function file(g: Game, agent: number, id: number, roof = false) {
  const a = g.agents[agent],
    x = schedule(g.p, a.line);
  g.contracts[agent] = g.products[a.line] = x;
  const q: Claim = {
    agent,
    id,
    line: a.line,
    day: g.day,
    area: a.area,
    amount: roof ? 28750 : 950,
    filed: roof ? 29000 : 2200,
    peril: roof ? 1 : 2,
    fraud: "",
    score: 0,
    shop: 0,
    status: "Pending",
  };
  if (roof) {
    x.excess = 250;
    q.roof = { limit: 30000, cover: 1, excess: 250, proof: false };
    q.hazard = 0;
  }
  changeReserve(g, a, q.amount);
  return q;
}
function attach(g: Game, q: Claim) {
  const c = assessment(g, q, {
    gross: q.filed!,
    amount: q.amount,
    excluded: false,
    item: undefined,
    condition: undefined,
  });
  c.appeal = true;
  g.interviews!.unshift(c);
  return c;
}
function inspect(g: Game) {
  for (const question of ["check", "value", "proof"])
    act(g, { kind: "askClaim", id: 1, question });
}
test("a documented camera settlement pays once, survives review across New Year and earns a tapered bonus", () => {
  for (const rep of [50, 90]) {
    const g = start();
    g.day = 355;
    g.rep = rep;
    const a = g.agents.find(
      (a) => a.line === 3 && sample(g, a.id, 2, 4) >= 0.5,
    )!;
    const c = attach(g, file(g, a.id, 1));
    c.assessment!.public = true;
    const ruling = solution(c.assessment!);
    act(g, { kind: "assess", id: 1, ruling });
    assert.equal(c.refusal, undefined);
    inspect(g);
    act(g, { kind: "assess", id: 1, ruling });
    assert.equal(g.y.claims, 750);
    assert.equal(inHouseReserve(g), 200);
    const saved = deserializeGame("lz:" + LZ.compressToUTF16(serializeGame(g)));
    const copy = saved.interviews![0];
    saved.day = copy.reviewDay;
    saved.period = 1;
    resolveReview(saved);
    resolveReview(saved);
    assert.equal(inHouseReserve(saved), 0);
    assert.equal(saved.y.reserveChange, 0);
    assert.equal(copy.assessment?.total, 750);
    assert.equal(copy.result?.fine, 0);
    assert.ok(Math.abs(saved.rep - rep - (rep === 50 ? 5.4 : 1.08)) < 1e-6);
    assert.equal(caseModifier(saved, "renewal", 3), 0.02);
    saved.day += 365;
    assert.equal(caseModifier(saved, "renewal", 3), 0);
  }
});
test("Board corrects only the shortfall, with one fine and no credit for withholding money", () => {
  for (const reason of ["exclude", "fraud", "pay"] as const) {
    const g = start();
    g.day = 355;
    g.rep = 50;
    const a = g.agents.find(
      (a) => a.line === 3 && sample(g, a.id, 2, 4) < 0.5,
    )!;
    const c = attach(g, file(g, a.id, 1)),
      d = c.assessment!;
    d.public = true;
    inspect(g);
    const ruling = solution(d);
    ruling.reason = reason;
    ruling.lines[2].option = 1;
    act(g, { kind: "assess", id: 1, ruling });
    const paid = reason === "pay" ? 750 : 0;
    assert.equal(g.y.claims, paid);
    assert.equal(inHouseReserve(g), 950 - paid);
    g.day = c.reviewDay;
    resolveReview(g);
    assert.equal(g.y.claims, 950);
    assert.equal(c.result?.fine, (950 - paid) / 2);
    assert.equal(g.rep, reason === "fraud" ? 38.6 : 40.6);
    assert.equal(d.saved, 0);
    assert.equal(g.y.reserveChange, 0);
    assert.equal(g.audit.evidence.refused, 1);
  }
});
test("linked roof invoices retain separate excesses, reversals and one decision per storm", () => {
  for (const exception of [false, true]) {
    const g = start();
    g.day = 10;
    g.rep = 50;
    const ids = new Set<number>();
    for (let i = 1; i <= 8; i++) {
      const a = g.agents.find(
        (a) =>
          a.line === 5 &&
          !ids.has(a.id) &&
          (i === 1
            ? sample(g, a.id, 1, 5) < 0.5
            : sample(g, a.id, 1, i + 40) < 0.25 === (exception && i === 8)),
      )!;
      ids.add(a.id);
      g.queue.push(file(g, a.id, i, true));
    }
    const c = attach(g, g.queue.shift()!),
      d = c.assessment!;
    assert.equal(g.queue.length, 0);
    assert.equal(inHouseReserve(g), 230000);
    inspect(g);
    const ruling = solution(d);
    ruling.lines[7].option = 1;
    act(g, { kind: "assess", id: 1, ruling });
    assert.equal(g.y.claims, 86000);
    assert.equal(inHouseReserve(g), 144000);
    g.day = c.reviewDay;
    resolveReview(g);
    assert.equal(g.y.reserveChange, 0);
    assert.equal(inHouseReserve(g), 0);
    assert.equal(g.impact.current.settled, 8);
    assert.equal(d.saved, exception ? 126000 : 144000);
    assert.equal(c.result?.fine, exception ? 9000 : 0);
    assert.equal(c.loss, 232000);
    assert.equal(d.public, true);
    assert.equal(g.rep, exception ? 34.3 : 61.7);
  }
});
test("published evidence gates and deterministic replay of object pricing", () => {
  const g = start(),
    x = schedule(g.p, 3);
  const opening = productResearch(g);
  assert.equal(opening.months, 0);
  assert.equal(opening.detail, true);
  assert.equal(opening.lines[3].national[0].change, null);
  x.modules[2].mode = "optional";
  x.modules[2].byObject = [1, 2, 3, 4];
  const edit = { kind: "product" as const, line: 3, value: x };
  act(g, edit);
  advance(g, 90);
  const revised = structuredClone(edit);
  revised.value.modules[2].byObject = [7, 8, 9, 10];
  act(g, revised);
  advance(g, 40);
  assert.ok(g.book.length);
  for (const id of g.book) {
    const a = g.agents[id],
      m = g.contracts[id].modules!.find((m) => m.id === "p2");
    if (m) assert.equal(m.price, (a.joined > 90 ? 7 : 1) + a.segment);
  }
  const data = productResearch(g);
  assert.equal(data.through, opening.through);
  assert.ok(data.months > 0);
  assert.ok(data.lines[3].book.claims > 0);
  assert.equal(data.lines[3].perils.reduce((n, p) => n + p.claims, 0), data.lines[3].book.claims);
  const copy = replay({
    seed: g.seed,
    day: g.day,
    logs: [
      { day: 0, kind: "decision", action: { kind: "office", city: 0 } },
      { day: 0, kind: "decision", action: { kind: "staff", team: 0, delta: 1 } },
      { day: 0, kind: "decision", action: edit },
      { day: 90, kind: "decision", action: revised },
    ],
  });
  assert.deepEqual(copy.contracts, g.contracts);
  assert.deepEqual(copy.moduleRows, g.moduleRows);
  assert.deepEqual(productResearch(copy), data);
});

test("the archive preserves issued modules, historical claims and premium allocations", async () => {
  const g = startCompany(
    { name: "Alpine", years: 5, mode: "sandbox" },
    537,
    "terms",
  );
  act(g, { kind: "office", city: 0 });
  act(g, { kind: "staff", team: 0, delta: 1 });
  for (const line of [2, 3, 5]) {
    const x = schedule(g.p, line);
    x.modules.push(moduleOf(catalogue[line][3], "optional"));
    act(g, { kind: "product", line, value: x });
  }
  advance(g, 365);
  assert.ok(g.book.length);
  const rows = Object.values(g.moduleRows);
  assert.ok(Math.abs(rows.reduce((n, r) => n + r.annual, 0) - g.annual) < 0.01);
  assert.ok(rows.some((r) => r.paid > 0));
  const totals = Object.values(g.coverageTotals);
  for (const r of totals)
    assert.equal(r.eligible - r.share - r.capped - r.excess, r.due);
  assert.equal(
    rows.reduce((n, r) => n + r.paid, 0),
    totals.reduce((n, r) => n + r.paid, 0),
  );
  g.ending = "The quiet survivor";
  await archive(g, []);
  const copy = await snapshot("terms");
  assert.deepEqual(copy.moduleRows, g.moduleRows);
  assert.deepEqual(copy.coverageTotals, g.coverageTotals);
  for (const line of [2, 3, 5]) {
    const recent = modulePeriod(copy, line, 6)!;
    const lifetime = modulePeriod(copy, line, 0)!;
    const earned = (rows: typeof recent.rows) =>
      rows.reduce((sum, r) => sum + r.earned, 0);
    assert.ok(earned(recent.rows) < earned(lifetime.rows));
    assert.ok(earned(recent.rows) > 0);
    assert.equal(
      recent.rows.reduce((sum, r) => sum + r.paid, 0),
      recent.totals?.paid ?? 0,
    );
    assert.deepEqual(recent, modulePeriod(g, line, 6));
  }
  assert.deepEqual(copy.contracts, JSON.parse(JSON.stringify(g.contracts)));
});

test("December underpayment stays reserved until January and posts only the correction and fine in year two", () => {
  const g = start();
  advance(g, 358);
  const a = g.agents.find((a) => a.line === 3 && sample(g, a.id, 2, 4) < 0.5)!;
  const c = attach(g, file(g, a.id, 1));
  g.products[3] = null;
  inspect(g);
  const ruling = solution(c.assessment!);
  ruling.lines[2].option = 1;
  act(g, { kind: "assess", id: 1, ruling });
  advance(g, 7);
  assert.equal(g.reports[0].paid, 750);
  assert.equal(g.reports[0].claims, 950);
  assert.equal(inHouseReserve(g), 200);
  advance(g, c.reviewDay - g.day);
  assert.equal(c.result?.fine, 100);
  assert.equal(g.y.claims, 200);
  assert.equal(g.y.reserveChange, -200);
  assert.equal(inHouseReserve(g), 0);
});

test("all line presets, extension prerequisites, exact boundaries and household surcharges", () => {
  const g = start();
  for (const [line, specs] of catalogue.entries()) {
    const x = schedule(g.p, line);
    assert.ok(validSchedule(line, x));
    for (const spec of specs.slice(3)) {
      const extra = moduleOf(spec, "optional");
      if (spec.kind === "item")
        extra.limit = Math.min(extra.limit, x.modules[spec.peril].limit);
      const value = { ...x, modules: [...x.modules, extra] };
      assert.ok(validSchedule(line, value), spec.name);
      assert.equal(
        validSchedule(line, {
          ...value,
          modules: value.modules.filter((m) => m.id !== "p" + spec.peril),
        }),
        false,
      );
      assert.equal(
        validSchedule(line, {
          ...value,
          modules: [...x.modules, { ...extra, byObject: [1, -1, 2, 3] }],
        }),
        false,
      );
    }
  }
  const x = schedule(g.p, 3);
  assert.equal(settleLoss(x, 3, 2, 50), 0);
  assert.equal(settleLoss(x, 3, 2, 51), 1);
  assert.equal(settleLoss(x, 3, 2, 1000), 950);
  assert.equal(settleLoss(x, 3, 2, 1001), 950);
  x.modules.push(moduleOf(catalogue[3].find((m) => m.id === "bag-plus")!));
  assert.equal(settleLoss(x, 3, 2, 1300, "phone"), 1150);
  x.modules.push(moduleOf(catalogue[3].find((m) => m.id === "electronics")!));
  assert.equal(validSchedule(3, x), false);
});

test("public evidence beats blanket grants, cuts and accusations across the same travel files", () => {
  const totals = [];
  const g = start();
  g.day = 355;
  // Every strategy sees both ownership outcomes, a real exclusion and fraud.
  for (const strategy of ["evidence", "grant", "cut", "accuse"]) {
    let reputation = 0,
      cost = 0,
      fines = 0,
      supported = 0;
    for (const owned of [false, true])
      for (const kind of ["covered", "excluded", "fraud"]) {
        const a = g.agents.find(
          (a) => a.line === 3 && sample(g, a.id, 2, 4) < 0.5 === owned,
        )!;
        g.rep = 50;
        g.interviews = [];
        const q = file(g, a.id, 1);
        if (kind === "fraud") q.fraud = "Staged";
        const c = assessment(g, q, {
          gross: 2200,
          item: undefined,
          excluded: kind === "excluded",
          condition: "Unattended luggage",
          amount: 950,
        });
        g.interviews.push(c);
        c.appeal = true;
        inspect(g);
        const visible = (id: string) =>
          c.questions.find((v) => v.id === id && c.asked.includes(id))!.answer;
        const ruling = defaultRuling(c.assessment!);
        ruling.source = "check";
        ruling.reason =
          strategy === "accuse"
            ? "fraud"
            : strategy === "cut"
              ? "exclude"
              : "pay";
        if (strategy === "evidence") {
          ruling.reason = visible("check").includes("admission")
            ? "fraud"
            : visible("check").includes("excluded circumstances")
              ? "exclude"
              : "pay";
          ruling.lines[0] = { source: "proof", option: 1 };
          ruling.lines[2] = {
            source: "value",
            option: +visible("value").includes("employer owns"),
          };
        }
        act(g, { kind: "assess", id: 1, ruling });
        g.day = c.reviewDay;
        resolveReview(g);
        reputation += c.result!.reputation;
        cost += c.assessment!.total! + c.result!.fine;
        fines += c.result!.fine;
        supported += Number(c.assessment!.grade === "supported");
        g.day = 355;
      }
    totals.push({ strategy, reputation, cost, fines, supported });
  }
  assert.equal(totals[0].supported, 6);
  assert.equal(totals[0].cost, 1700);
  for (const other of totals.slice(1)) {
    assert.ok(other.cost > totals[0].cost);
    assert.ok(other.reputation < totals[0].reputation);
  }
});
