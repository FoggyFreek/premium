import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import LZ from "lz-string";
import { act, resolveReview } from "../src/engine/actions";
import {
  availableQuestions,
  refusalReasons,
  startInterview,
} from "../src/engine/interviews";
import { incidents, paperwork } from "../src/config/interviewScenes";
import {
  caseJudgement,
  caseModifier,
  caseStreak,
  decisiveCheck,
} from "../src/engine/interviewImpact";
import { makeStory, selectCase, tones } from "../src/engine/interviewStory";
import { bear, casebook } from "../src/config/casebook";
import { perils } from "../src/engine/risk";
import { buyer, competition } from "../src/engine/underwriting";
import { auditChance } from "../src/engine/audit";
import { bind } from "../src/engine/reinsurance";
import { disrupt, FRAUD } from "../src/engine/systems";
import { replay, type Playtest } from "../src/engine/replay";
import {
  create,
  defaults,
  standard,
  capitalRequirements,
  claimDetection,
  incurred,
  type Action,
} from "../src/engine/model";
import { fileLoss } from "../src/engine/claims";
import { changeReserve } from "../src/engine/performance";
import { schedule } from "../src/engine/coverage";
import { tick } from "../src/engine/tick";
import { deserializeGame, serializeGame } from "../src/stores/save";

function setup(seed = 42, line = 2) {
  const g = create(seed, { ...defaults, samples: 500, sigma: 0 });
  act(g, { kind: "office", city: 0 });
  g.day = 300;
  const a = g.agents.find((p) => p.line === line)!;
  a.count = 1;
  a.owner = 0;
  a.joined = a.renewed = 5;
  g.products[line] = standard(g.p, line);
  g.contracts[a.id] = {
    ...g.products[line]!,
    cover: 0.8,
    excess: 100,
    proof: true,
    frame: line === 2,
    // Keep the large-loss fixture at five times mean severity on total theft.
    ...(line === 2 && { insuredValue: 5 * g.p.sev2 }),
  };
  return { g, a };
}

function reportLoss(
  { g, a }: ReturnType<typeof setup>,
  fraud = false,
  peril = 0,
) {
  const severity =
    5 / (a.local.severity[peril] * a.value * (fraud ? g.p.severityFraud : 1));
  fileLoss(g, a, peril, severity, 1, fraud);
}

// Fraudsters in these fixtures tell the truth unless a bluff is requested.
function openCase(seed = 42, fraud = false, bluff?: "timeline" | "witness") {
  for (let serial = 0; serial < 400; serial++) {
    const s = setup(seed);
    s.g.serial = serial;
    reportLoss(s, fraud);
    const c = s.g.interviews?.[0];
    if (
      c &&
      c.bluff === bluff &&
      c.questions.some((q) => q.id === "timeline" && q.tone)
    )
      return s;
  }
  throw Error("No matching interview");
}
const isGuarded = (tone?: string) =>
  (tones.guarded as readonly string[]).includes(tone!);

test("the new cases support both verdicts through either evidence route", () => {
  const expected = [
    "Collision",
    "Theft",
    "Theft",
    "Medical",
    "Collision",
    "Water",
    "Burglary",
    "Property damage",
  ];
  assert.deepEqual(
    casebook.map((c, i) => perils[i][c.peril]),
    expected,
  );
  for (const [index, story] of [...casebook, bear].entries()) {
    const line = index === 8 ? 0 : index;
    const peril = index === 8 ? 1 : casebook[line].peril;
    assert.ok(
      existsSync(
        new URL(
          "../public/claims/" + story.illustration + ".jpg",
          import.meta.url,
        ),
      ),
    );
    const files = [false, true].map((fraud) => {
      const s = setup(41, line);
      s.a.segment = 2;
      // Seed 41, day 300 selects the new opening on filing 16 and the bear on 258.
      s.g.serial = index === 8 ? 257 : 15;
      reportLoss(s, fraud, peril);
      const file = s.g.interviews![0];
      assert.equal(file.illustration, story.illustration);
      assert.equal(file.statement, story.opening[1]);
      assert.ok(file.proofNote);
      assert.doesNotMatch(
        file.statement,
        /\b(says|said|reports|insists|receipt|valuation)\b/i,
      );
      assert.equal(file.conclusion, story.trail.conclusion[Number(fraud)]);
      assert.doesNotMatch(JSON.stringify(file.questions), /undefined|\{\w+\}/);
      const raw = serializeGame(s.g);
      for (const route of ["timeline", "witness"]) {
        const g = deserializeGame(
          route === "timeline" ? raw : "lz:" + LZ.compressToUTF16(raw),
        );
        const c = g.interviews![0],
          id = c.claim.id;
        assert.equal(c.illustration, story.illustration);
        const check = c.bluff ? decisiveCheck(c) : route + "Check";
        for (const question of c.bluff
          ? ["detail", route, check]
          : [route, check, "proof"])
          act(g, { kind: "askClaim", id, question });
        act(g, {
          kind: "decideClaim",
          id,
          verdict: fraud ? "reject" : "grant",
          citation: check,
        });
        if (fraud) {
          g.day = c.reviewDay;
          resolveReview(g);
        }
        assert.equal(caseJudgement(c)?.grade, "supported");
      }
      return file;
    });
    const [honest, fake] = files;
    assert.equal(honest.statement, fake.statement);
    assert.equal(honest.discrepancy, fake.discrepancy);
    assert.deepEqual(
      honest.questions.map((q) => q.prompt),
      fake.questions.map((q) => q.prompt),
    );
    for (const q of honest.questions) {
      const other = fake.questions.find((x) => x.id === q.id)!;
      const changed =
        q.id === "witnessCheck" ||
        (q.id === "timeline" && fake.bluff !== "timeline") ||
        (q.id === "witness" && fake.bluff === "witness");
      assert.equal(q.answer !== other.answer, changed, q.id);
    }
  }
});

test("the bear is rare, restricted to collision or glass and never repeats", () => {
  const file = openCase(41).g.interviews![0];
  const claim = { ...file.claim, line: 0, peril: 0 };
  for (const peril of [0, 1]) {
    assert.equal(
      selectCase([], { ...claim, peril }, 0, () => 0.049),
      bear,
    );
    assert.notEqual(
      selectCase([], { ...claim, peril }, 0, () => 0.05),
      bear,
    );
    assert.notEqual(
      selectCase(
        [{ ...file, claim, illustration: "bear" }],
        { ...claim, peril },
        0,
        () => 0,
      ),
      bear,
    );
  }
  assert.equal(
    selectCase([], { ...claim, peril: 2 }, 0, () => 0),
    undefined,
  );
  assert.equal(
    selectCase([], { ...claim, line: 4, peril: 1 }, 1, () => 0),
    undefined,
  );
});

test("judgement waits for closure and credits the evidence used for the decision", () => {
  for (const [fraud, reject, questions, citation, expected] of [
    [false, false, [], "", "guess"],
    [false, false, ["proof", "detail", "timeline"], "", "guess"],
    [false, false, ["timeline", "timelineCheck"], "", "missingProof"],
    [false, false, ["proof", "witness", "witnessCheck"], "", "supported"],
    [true, true, [], "discrepancy", "guess"],
    [true, true, ["timeline", "timelineCheck"], "discrepancy", "uncited"],
    [true, true, ["timeline", "timelineCheck"], "timelineCheck", "supported"],
    [true, false, ["proof", "witness", "witnessCheck"], "", "wrong"],
    [false, true, ["timeline", "timelineCheck"], "timelineCheck", "wrong"],
    [false, true, [], "proof", "wrong"],
  ] as const) {
    const { g } = openCase(41, fraud),
      c = g.interviews![0],
      id = c.claim.id;
    for (const question of questions)
      act(g, { kind: "askClaim", id, question });
    assert.equal(caseJudgement(c), undefined);
    if (reject && !fraud) c.appeal = !!questions.length;
    act(g, {
      kind: "decideClaim",
      id,
      verdict: reject ? "reject" : "grant",
      citation,
    });
    if (reject) {
      assert.equal(caseJudgement(c), undefined);
      g.day = c.reviewDay;
      resolveReview(g);
    }
    const judgement = caseJudgement(c)!;
    assert.equal(judgement.grade, expected);
    const effect = c.result!.effect!;
    assert.equal(
      effect.renewal > 0 || effect.detection > 0,
      expected === "supported",
    );
    const restored = deserializeGame(serializeGame(g));
    restored.day += 400;
    assert.deepEqual(caseJudgement(restored.interviews![0]), judgement);
  }
  const { g } = openCase(41),
    c = g.interviews![0],
    id = c.claim.id;
  c.terms.proof = false;
  for (const question of ["timeline", "timelineCheck"])
    act(g, { kind: "askClaim", id, question });
  act(g, { kind: "decideClaim", id, verdict: "grant" });
  assert.equal(caseJudgement(c)?.grade, "supported");
});

test("the filing stream stays aligned and instant payments keep priority", () => {
  const s = setup(41);
  const old = structuredClone(s.g);
  old.interviews = null;
  reportLoss(s);
  reportLoss({ g: old, a: old.agents[s.a.id] });
  assert.equal(s.g.rng, old.rng);
  assert.deepEqual(s.g.interviews![0].claim, old.queue[0]);
  const instant = setup(41);
  instant.g.rd.done.instant = 1;
  instant.g.p.instant = 1e6;
  reportLoss(instant);
  assert.equal(instant.g.recent.length, 1);
  assert.equal(instant.g.interviews!.length, 0);
});

test("trained investigators give a lead during a screening outage and unattended play grants once", () => {
  const s = setup(41),
    { g } = s;
  g.teams[2].count = 1;
  g.teams[2].skill = 5;
  disrupt(g, FRAUD);
  reportLoss(s, true);
  const c = g.interviews![0];
  assert.ok(c.lead);
  assert.equal(c.screened, false);
  tick(g);
  assert.equal(c.claim.status, "Paid");
  assert.equal(c.claim.paid, c.claim.amount);
  assert.equal(g.impact.current.fraud, 0);
  assert.equal(s.a.frauds, 1);
});

test("one company-wide interview per rolling year, including after reload", () => {
  const s = openCase(),
    g = s.g;
  const c = g.interviews![0],
    id = c.claim.id;
  assert.ok(!g.queue.some((q) => q.id === id));
  const held = capitalRequirements(g).claims;
  assert.equal(
    held,
    g.queue.reduce((sum, q) => sum + q.amount, 0) + c.claim.amount,
  );
  act(g, { kind: "claim", id, choice: "Investigate" });
  assert.equal(capitalRequirements(g).claims, held);
  act(g, { kind: "decideClaim", id, verdict: "grant" });
  assert.equal(capitalRequirements(g).claims, held - c.claim.amount);
  assert.equal(g.y.claims, c.claim.amount);
  const loaded = deserializeGame(serializeGame(g));
  const car = loaded.agents.find((a) => a.line === 0)!;
  car.count = 1;
  car.owner = 0;
  car.joined = 100;
  loaded.products[0] = loaded.contracts[car.id] = standard(loaded.p, 0);
  const next = { g: loaded, a: car };
  loaded.day = 664;
  for (let i = 0; i < 80; i++) reportLoss(next);
  assert.equal(loaded.interviews!.length, 1);
  loaded.day++;
  for (let i = 0; i < 80; i++) reportLoss(next);
  assert.deepEqual(
    loaded.interviews!.map((c) => c.claim.day),
    [665, 300],
  );
});

test("all 24 perils offer different stories without giving away the finding at intake", () => {
  const titles = new Set<string>();
  for (let line = 0; line < 8; line++)
    for (let peril = 0; peril < 3; peril++) {
      const s = setup(41, line);
      const fake = structuredClone(s.g);
      reportLoss(s, false, peril);
      reportLoss({ g: fake, a: fake.agents[s.a.id] }, true, peril);
      const c = s.g.interviews![0],
        f = fake.interviews![0];
      assert.ok(c && f, "line " + line + ", peril " + peril);
      assert.equal(c.statement, f.statement);
      assert.equal(c.discrepancy, f.discrepancy);
      assert.deepEqual(
        c.questions.map((q) => q.prompt),
        f.questions.map((q) => q.prompt),
      );
      assert.equal(c.lead, f.lead);
      assert.ok(!JSON.stringify(c.questions).includes("{mine}"));
      for (const id of ["timeline", "witness"]) {
        // One reply and both records always separate the two findings.
        const path = (file: typeof c) =>
          file.questions
            .filter((q) => q.id === id || q.after)
            .map((q) => q.answer);
        assert.equal(path(c).length, 3);
        assert.notDeepEqual(path(c), path(f));
      }
      titles.add(c.title);
      act(s.g, { kind: "decideClaim", id: c.claim.id, verdict: "grant" });
      s.g.day += 365;
      for (let i = 0; i < 80 && s.g.interviews!.length === 1; i++)
        reportLoss(s, false, peril);
      const next = s.g.interviews![0];
      assert.notEqual(c.title, next.title);
      assert.notEqual(c.statement, next.statement);
      assert.notEqual(c.discrepancy, next.discrepancy);
      titles.add(next.title);
    }
  assert.equal(titles.size, 48);
});

test("each product has two independent routes, frozen terms and validated decisions", () => {
  for (const [line, story] of casebook.entries()) {
    const s = setup(41, line),
      { g, a } = s;
    reportLoss(s, false, story.peril);
    const c = g.interviews![0],
      id = c.claim.id;
    assert.equal(c.title, incidents[line][story.peril].primary[0]);
    const rng = g.rng;
    g.contracts[a.id].proof = false;
    assert.ok(c.terms.proof);
    assert.ok([4, 5].includes(availableQuestions(c).length));
    assert.equal(c.questions.filter((q) => q.after).length, 2);
    const ask = (question: string) =>
      act(g, { kind: "askClaim", id, question });
    ask("timelineCheck");
    act(g, { kind: "askClaim", id: id + 1, question: "proof" });
    act(g, {
      kind: "decideClaim",
      id,
      verdict: "reject",
      citation: "witnessCheck",
    });
    assert.equal(c.refusal, undefined);
    assert.deepEqual(c.asked, []);
    for (const k of [
      "timeline",
      "timeline",
      "proof",
      "timelineCheck",
      "detail",
    ])
      ask(k);
    assert.deepEqual(c.asked, ["timeline", "proof", "timelineCheck"]);
    assert.deepEqual(
      refusalReasons(c).map((r) => r.id),
      ["discrepancy", "timelineCheck"],
    );
    assert.equal(g.rng, rng);
    assert.equal(availableQuestions(c).length, 0);
    act(g, { kind: "rule", key: "hide", value: 1 });
    for (let i = 0; i < 2; i++)
      act(g, { kind: "decideClaim", id, verdict: "grant" });
    assert.equal(g.y.claims, c.claim.amount);
    assert.equal(g.impact.current.settled, 1);
  }
});

test("larger interviews reward evidence and penalize mistakes more, even when nothing is paid", () => {
  for (const fraud of [false, true]) {
    const original = openCase(41, fraud).g;
    for (const amount of [10000, 30000]) {
      const points = amount === 10000 ? 6 : 8;
      for (const reject of [false, true]) {
        const g = structuredClone(original);
        const c = g.interviews![0],
          id = c.claim.id;
        g.rep = 40;
        g.p.fast = 0;
        changeReserve(g, g.agents[c.claim.agent], amount - c.claim.amount);
        c.claim.amount = amount;
        c.appeal = true;
        for (const question of ["timeline", "timelineCheck", "proof"])
          act(g, { kind: "askClaim", id, question });
        act(g, {
          kind: "decideClaim",
          id,
          verdict: reject ? "reject" : "grant",
          citation: "timelineCheck",
        });
        g.day = c.reviewDay;
        resolveReview(g);
        const delta =
          reject === fraud ? points : reject ? -points - 4 : -points / 2;
        assert.equal(c.result?.reputation, delta);
        assert.equal(g.rep, 40 + delta);
        assert.equal(g.impact.current.claimRep, delta);
      }
    }
  }
});

test("refusals keep one reserve until a fixed review date and apply consequences once", () => {
  for (const [seed, fraud, appeal] of [
    [41, false, true],
    [42, false, false],
    [41, true, false],
  ] as const) {
    const { g, a } = openCase(seed, fraud);
    const c = g.interviews![0],
      id = c.claim.id,
      amount = c.claim.amount;
    const { cash, rep } = g;
    assert.equal(a.frauds, 0);
    act(g, { kind: "askClaim", id, question: "timeline" });
    act(g, { kind: "decideClaim", id, verdict: "reject", citation: "proof" });
    act(g, { kind: "decideClaim", id, verdict: "grant" });
    assert.ok(c.reviewDay >= 314 && c.reviewDay <= 321);
    g.day = c.reviewDay - 1;
    resolveReview(g);
    assert.equal(g.recent.length, 0);
    assert.equal(g.cash, cash);
    assert.equal(g.rep, rep);
    assert.equal(capitalRequirements(g).claims, amount);
    const raw = serializeGame(g);
    for (const copy of [
      g,
      deserializeGame(raw),
      deserializeGame("lz:" + LZ.compressToUTF16(raw)),
    ]) {
      copy.day++;
      resolveReview(copy);
      resolveReview(copy);
      assert.equal(copy.recent.length, 1);
      const fine = appeal ? Math.round(amount / 2) : 0;
      assert.equal(copy.y.items.fines ?? 0, fine);
      assert.equal(copy.y.claims, appeal ? amount : 0);
      assert.equal(copy.cash, cash - copy.y.claims - fine);
      assert.equal(incurred(copy.y), copy.y.claims);
      assert.equal(capitalRequirements(copy).claims, 0);
      assert.equal(copy.complaints, fraud ? 0 : 1);
      assert.equal(copy.rep, rep + (fraud ? 0 : appeal ? -9 : -5));
      assert.equal(copy.agents[a.id].caught, Number(fraud));
      assert.equal(copy.impact.current.fraud, fraud ? amount : 0);
      assert.equal(copy.impact.current.settled, 1);
      assert.equal(copy.impact.current.late, 0);
    }
  }
});

test("a year-end reversal uses original treaty credit and one prior-year reserve", () => {
  const s = setup(41),
    { g } = s;
  g.day = 358;
  g.annual = 5000;
  g.reinsurance.next = { xl: 0, stop: 85 };
  bind(g);
  for (let n = 0; n < 100 && !g.interviews!.length; n++) reportLoss(s);
  const c = g.interviews![0],
    id = c.claim.id;
  c.appeal = true;
  act(g, {
    kind: "decideClaim",
    id,
    verdict: "reject",
    citation: "discrepancy",
  });
  const opening = capitalRequirements(g).claims;
  const credit = g.reinsurance.credit;
  assert.ok(credit > 0);
  while (g.day < 365 && !g.ending) tick(g);
  assert.equal(g.reports[0].claims, opening);
  while (g.day < c.reviewDay && !g.ending) tick(g);
  assert.equal(g.impact.history[0].outstanding, opening);
  assert.equal(g.y.claims, c.claim.amount);
  assert.equal(incurred(g.y), 0);
  assert.equal(g.y.items.stopRecovery, -credit);
  assert.equal(g.reinsurance.credit, 0);
  assert.equal(g.reports[0].claims, opening);
});

test("unsupported perils, delegation, retired products and closing days bypass interviews", () => {
  const s = setup(41),
    { g, a } = s;
  const claim = openCase(41).g.interviews![0].claim;
  assert.equal(startInterview(g, { ...claim, peril: 3 }, claim.amount), false);
  for (const mode of [
    "retired",
    "delegated",
    "closing",
    "last weeks",
    "waiting",
    "small",
  ]) {
    const copy = structuredClone(g),
      agent = copy.agents[a.id];
    const x = copy.contracts[a.id];
    if (mode === "retired") copy.products[2] = null;
    if (mode === "waiting") {
      agent.joined = 299;
      x.wait = true;
    }
    if (mode === "delegated") {
      x.partner = 0;
      x.settles = true;
    }
    if (mode === "closing") copy.day = 365;
    if (mode === "last weeks") copy.day = 365 * copy.p.years - 20;
    if (mode === "small") x.cover = 0.1;
    for (let i = 0; i < 30; i++) reportLoss({ g: copy, a: agent });
    assert.equal(copy.interviews!.length, 0, mode);
    assert.equal(copy.queue.length + copy.partnerQueue.length, 30);
  }
});

test("editor products offer a fraud interview after a coverage review and replay both", () => {
  const g = create(1);
  const logs: Playtest["logs"] = [];
  function play(action: Action) {
    logs.push({ day: g.day, kind: "decision", action });
    act(g, action);
  }
  play({ kind: "office", city: 1 });
  play({ kind: "staff", team: 0, delta: 3 });
  play({ kind: "staff", team: 1, delta: 8 });
  for (let line = 0; line < 8; line++)
    play({ kind: "product", line, value: schedule(g.p, line) });
  while (g.interviews!.length < 2 && g.day < 730 && !g.ending) tick(g);
  const [fraud, coverage] = g.interviews!;
  assert.ok(coverage?.assessment);
  assert.ok(fraud?.terms.modules);
  assert.equal(fraud.assessment, undefined);
  assert.ok(fraud.questions.length);
  assert.ok(fraud.claim.day - coverage.claim.day >= 365);
  const copy = replay({ seed: g.seed, logs, day: g.day });
  assert.deepEqual(copy.interviews, g.interviews);
});

test("actual filings replay questions, review date and result across saves", () => {
  // The number of earlier filings determines the first interview on this seed.
  const g = create(66),
    logs: Playtest["logs"] = [];
  function play(action: Action) {
    logs.push({ day: g.day, kind: "decision", action });
    act(g, action);
  }
  play({ kind: "office", city: 1 });
  play({ kind: "staff", team: 0, delta: 3 });
  for (let line = 0; line < 8; line++)
    play({ kind: "product", line, value: standard(g.p, line) });
  while (!g.interviews!.length && g.day < 360 && !g.ending) tick(g);
  const c = g.interviews![0],
    id = c.claim.id;
  assert.equal(c.illustration, "passengers");
  play({ kind: "askClaim", id, question: "witness" });
  const restored = deserializeGame(serializeGame(g));
  play({ kind: "askClaim", id, question: "witnessCheck" });
  play({
    kind: "decideClaim",
    id,
    verdict: "reject",
    citation: "witnessCheck",
  });
  for (const l of logs.slice(-2)) act(restored, l.action!);
  while (g.day < c.reviewDay && !g.ending) {
    tick(g);
    tick(restored);
  }
  const run = {
    seed: g.seed,
    initial: g.initial,
    logs,
    day: g.day,
  };
  for (const company of [restored, replay(run)]) {
    assert.deepEqual(
      JSON.parse(JSON.stringify(company.interviews)),
      JSON.parse(JSON.stringify(g.interviews)),
    );
    assert.equal(company.cash, g.cash);
    assert.equal(company.rng, g.rng);
    assert.equal(company.rep, g.rep);
  }
});

test("evidence affects renewals and automatic detection on the original line for one year", () => {
  for (const fraud of [true, false])
    for (const checked of [true, false]) {
      const { g, a } = openCase(41, fraud),
        c = g.interviews![0],
        id = c.claim.id;
      if (checked)
        for (const question of ["proof", "timeline", "timelineCheck"])
          act(g, { kind: "askClaim", id, question });
      act(g, {
        kind: "decideClaim",
        id,
        verdict: checked && fraud ? "reject" : "grant",
        citation: "timelineCheck",
      });
      if (c.refusal) {
        assert.equal(caseModifier(g, "detection", 2), 0);
        g.day = c.reviewDay;
        resolveReview(g);
      }
      const next = deserializeGame(serializeGame(g));
      const base = structuredClone(next);
      base.interviews = [];
      // Price the issued 80% cover so the baseline stays below the 100% cap.
      const renewal = (company: typeof g) =>
        buyer(
          company,
          company.agents[a.id],
          company.contracts[a.id],
          competition(company, 2),
          50,
          0,
        ).probability(competition(company, 2).average);
      assert.ok(
        Math.abs(
          renewal(next) - renewal(base) - (checked && !fraud ? 0.02 : 0),
        ) < 1e-8,
      );
      assert.ok(
        Math.abs(
          claimDetection(next, 2) -
            claimDetection(base, 2) -
            (fraud ? (checked ? 0.06 : -0.06) : 0),
        ) < 1e-8,
      );
      assert.equal(claimDetection(next, 1), claimDetection(base, 1));
      assert.equal(caseModifier(next, "renewal", 0), 0);
      next.day += 364;
      assert.equal(
        caseModifier(next, "detection", 2),
        caseModifier(g, "detection", 2),
      );
      next.day++;
      assert.equal(caseModifier(next, "renewal", 2), 0);
      assert.equal(claimDetection(next, 2), claimDetection(base, 2));
      disrupt(g, FRAUD);
      assert.equal(claimDetection(g, 2), 0);
    }
});
test("a second wrongful refusal increases audit risk without automatic guilt", () => {
  const s = openCase(41),
    { g } = s;
  for (let i = 0; i < 2; i++) {
    const c = g.interviews![0];
    act(g, {
      kind: "decideClaim",
      id: c.claim.id,
      verdict: "reject",
      citation: "proof",
    });
    g.day = c.reviewDay;
    resolveReview(g);
    assert.equal(c.result!.effect!.scrutiny, i === 1);
    assert.equal(g.audit.evidence.refused, 0);
    if (!i) {
      assert.equal(caseModifier(g, "renewal", 2), -0.08);
      g.day = 665;
      for (let n = 0; n < 80 && g.interviews!.length === 1; n++) reportLoss(s);
    }
  }
  const copy = deserializeGame(serializeGame(g));
  const baseline = structuredClone(copy);
  baseline.interviews = [];
  assert.ok(Math.abs(auditChance(copy) - auditChance(baseline) - 0.1) < 1e-8);
  copy.day += 365;
  assert.equal(auditChance(copy), auditChance(baseline));
});
test("the receipt explains both amounts only after the proof check, regardless of the verdict", () => {
  const claim = openCase(41).g.interviews![0].claim;
  for (const fraud of ["", "Staged claim"]) {
    const file = makeStory([], { ...claim, fraud }, () => 0.4, false);
    const proof = file.questions.find((q) => q.id === "proof")!;
    assert.match(file.proofNote, /two amounts.*tax section/);
    assert.doesNotMatch(file.statement, /receipt|tax/i);
    assert.doesNotMatch(file.proofNote, /subtotal|only once/i);
    assert.equal(proof.prompt, "Was tax charged twice?");
    assert.match(
      proof.answer,
      /subtotal before tax.*final total including tax.*only once/,
    );
  }
});

test("each paperwork template supports either finding with stable sources and no leftover tokens", () => {
  const claim = openCase(41).g.interviews![0].claim;
  for (let index = 0; index < paperwork.length; index++) {
    const pick = (key: number) =>
      key === 6 ? (index + 0.5) / paperwork.length : 0.2;
    const honest = makeStory([], claim, pick, true);
    const fake = makeStory([], { ...claim, fraud: "Staged claim" }, pick, true);
    assert.equal(honest.trail, index);
    assert.equal(fake.trail, index);
    assert.equal(fake.discrepancy, honest.discrepancy);
    assert.equal(fake.lead, honest.lead);
    assert.notEqual(fake.conclusion, honest.conclusion);
    for (const c of [fake, honest])
      for (const q of c.questions) {
        assert.doesNotMatch(q.answer, /undefined|\{|\}|fraud|fabricated/i);
        assert.equal(
          q.source,
          honest.questions.find((x) => x.id === q.id)!.source,
        );
      }
  }
});
test("dossier records match revealed identifiers for both findings on every trail", () => {
  const claim = openCase(41).g.interviews![0].claim;
  const images = new Set<string>();
  for (const [line, group] of incidents.entries())
    for (const peril of group.keys()) {
      // Both openings, every possible paperwork dispute, and both label orders.
      for (let index = -1; index < paperwork.length; index++)
        for (const roll of [0.08, 0.25, 0.42, 0.58, 0.75, 0.92]) {
          const pick = (key: number) =>
            key === 5
              ? index < 0
                ? 0.9
                : 0
              : key === 6
                ? (index + 0.5) / paperwork.length
                : roll;
          const stories = ["", "Staged claim"].map((fraud) =>
            makeStory([], { ...claim, line, peril, fraud }, pick, true),
          );
          const [honest, fake] = stories;
          assert.equal(
            honest.statement,
            (index < 0 ? group[peril].primary : group[peril].alternate)[1],
          );
          assert.doesNotMatch(
            honest.statement,
            /\b(says|said|insists|receipt|valuation)\b/i,
          );
          assert.equal(honest.proofNote, fake.proofNote);
          assert.equal(honest.statement, fake.statement);
          assert.equal(honest.serviceCard, fake.serviceCard);
          assert.equal(honest.discrepancy, fake.discrepancy);
          assert.deepEqual(
            honest.questions.find((x) => x.id === "timelineCheck"),
            fake.questions.find((x) => x.id === "timelineCheck"),
          );
          for (const file of stories) {
            const get = (id: string) =>
              file.questions.find((x) => x.id === id)!;
            const register = get("timelineCheck").attachment;
            const identity = get("witnessCheck").attachment;
            assert.ok(
              register?.kind === "register" && identity?.kind === "identity",
            );
            assert.equal(
              get("timeline").answer.includes(identity.value),
              file.bluff !== "timeline",
              file.title,
            );
            assert.ok(get("witnessCheck").answer.includes(identity.value));
            assert.ok(register.entries.length);
            assert.doesNotMatch(
              JSON.stringify(file),
              /undefined|\{\w+\}|the form has the number/i,
            );
            for (const q of file.questions)
              for (const value of q.references ?? []) {
                assert.ok(q.answer.includes(value));
                assert.notEqual(value, file.serviceCard);
                if (
                  q.id === "timelineCheck" ||
                  (q.id === "witness" && file.bluff !== "witness")
                )
                  assert.ok(
                    register.entries.some(
                      ([ref, description]) =>
                        ref === value || description.includes(value),
                    ),
                    file.title + " · " + value,
                  );
              }
            images.add(
              file.trail === undefined
                ? `scene-${line}-${peril}`
                : "paper-" + file.trail,
            );
            images.add(get("proof").attachment!.kind);
          }
        }
    }
  images.add("registry");
  assert.equal(images.size, 33);
  for (const name of images)
    assert.ok(
      existsSync(new URL("../public/claims/" + name + ".jpg", import.meta.url)),
      name,
    );
});
test("either interview route identifies the decisive event before the verdict", () => {
  const claim = openCase(41).g.interviews![0].claim;
  for (const [line, peril, trail, clue] of [
    [0, 2, -1, /forged.*stairs/i],
    [1, 2, -1, /scratch.*(matinee|evening show)/i],
    [5, 1, -1, /opening.*(east|west)|(east|west).*opening/i],
    [6, 1, -1, /(striped|plain).*(soaked|saturated)/i],
    [
      2,
      0,
      2,
      /(morning|evening).*paid in full|paid in full.*(morning|evening)/i,
    ],
  ] as const)
    for (const fraud of ["", "Staged claim"])
      for (const roll of [0.2, 0.8]) {
        const file = makeStory(
          [],
          { ...claim, line, peril, fraud },
          (key) =>
            key === 5
              ? trail < 0
                ? 1
                : 0
              : key === 6
                ? (trail + 0.5) / paperwork.length
                : roll,
          false,
        );
        for (const id of ["witness", "timelineCheck"])
          assert.match(file.questions.find((q) => q.id === id)!.answer, clue);
      }
});

test("both theft routes connect the insured bike to the disputed time or photo", () => {
  const claim = openCase(41).g.interviews![0].claim;
  for (const line of [1, 2])
    for (const fraud of ["", "Staged claim"])
      for (const roll of [0.2, 0.8]) {
        const story = casebook[line];
        const file = makeStory(
          [],
          { ...claim, line, peril: story.peril, fraud },
          () => roll,
          false,
          story,
        );
        const answer = (id: string) =>
          file.questions.find((q) => q.id === id)!.answer;
        for (const [identity, record] of [
          [
            file.bluff === "timeline" ? "witnessCheck" : "timeline",
            "timelineCheck",
          ],
          [
            "witnessCheck",
            file.bluff === "witness" ? "timelineCheck" : "witness",
          ],
        ]) {
          if (line === 1) {
            assert.match(file.statement, /see it .* at noon/);
            assert.match(file.discrepancy, /cover transferred .* at noon/);
            const bay = answer(identity).match(/B\d/)![0];
            const time = fraud ? "11:22" : "12:38";
            assert.ok(answer(record).includes(bay + " at " + time));
          } else {
            assert.match(file.discrepancy, /photo shows the insured frame/);
            const photo = answer(identity).match(/IMG-\d+/)![0];
            const finding = answer(record)
              .split(". ")
              .find((s) => s.includes(photo));
            assert.match(finding!, fraud ? /cellar/ : /stolen/);
          }
        }
      }
});

test("the campsite exchange can be reconstructed from either route with either map", () => {
  const claim = openCase(41).g.interviews![0].claim;
  for (const key of [0.2, 0.8])
    for (const fraud of ["", "Staged claim"]) {
      const file = makeStory(
        [],
        { ...claim, line: 4, peril: 0, fraud },
        (k) => (k === 33 ? key : 0.8),
        false,
      );
      const riversideStartedUnderAsh = file.discrepancy.includes(
        "riverside pitches were under the ash",
      );
      for (const id of ["timeline", "witness"]) {
        const evidence = file.questions
          .filter((q) => q.id === id || q.after === id)
          .map((q) => q.answer)
          .join(" ");
        assert.match(evidence, /ash row/);
        // Everyone moved to the opposite pitch. Only the ash row was hit.
        assert.equal(
          evidence.includes("hillside"),
          riversideStartedUnderAsh !== !!fraud,
        );
      }
    }
});
test("a correct guess or a missing required valuation earns no lasting bonus", () => {
  for (const fraud of [true, false]) {
    const { g } = openCase(41, fraud),
      c = g.interviews![0],
      id = c.claim.id;
    for (const question of ["timeline", "timelineCheck"])
      act(g, { kind: "askClaim", id, question });
    act(g, {
      kind: "decideClaim",
      id,
      verdict: fraud ? "reject" : "grant",
      citation: "discrepancy",
    });
    g.day = c.reviewDay;
    resolveReview(g);
    assert.equal(c.result!.effect!.renewal, 0);
    assert.equal(c.result!.effect!.detection, 0);
  }
});

test("a lie survives one matching record and falls to the record that checks it", () => {
  for (const bluff of ["timeline", "witness"] as const) {
    const misleading = bluff + "Check";
    const decisive = bluff === "timeline" ? "witnessCheck" : "timelineCheck";
    for (const [asked, citation, grade] of [
      [[bluff, misleading], misleading, "guess"],
      [["detail", bluff, decisive], decisive, "supported"],
      [
        ["detail", bluff, "timelineCheck", "witnessCheck"],
        misleading,
        "supported",
      ],
    ] as const) {
      const { g } = openCase(41, true, bluff),
        c = g.interviews![0],
        id = c.claim.id;
      assert.equal(decisiveCheck(c), decisive);
      if (asked.length > 3) act(g, { kind: "extendClaim", id });
      for (const question of asked) act(g, { kind: "askClaim", id, question });
      assert.deepEqual(c.asked, asked);
      const reply = c.questions.find((q) => q.id === bluff)!;
      const matching = c.questions.find((q) => q.id === misleading)!;
      // The lie names the damaged item in the record beside it.
      assert.ok(reply.references!.some((r) => matching.answer.includes(r)));
      act(g, {
        kind: "decideClaim",
        id,
        verdict: "reject",
        citation,
      });
      g.day = c.reviewDay;
      resolveReview(g);
      assert.equal(caseJudgement(c)!.grade, grade);
    }
  }
});

test("the second record opens after small talk and one question", () => {
  const { g } = openCase(41, false),
    c = g.interviews![0],
    id = c.claim.id;
  const ask = (question: string) => act(g, { kind: "askClaim", id, question });
  ask("timeline");
  ask("witnessCheck");
  assert.deepEqual(c.asked, ["timeline"]);
  ask("detail");
  ask("witnessCheck");
  assert.deepEqual(c.asked, ["timeline", "detail", "witnessCheck"]);
});

test("liars always change their manner and truthful customers only sometimes do", () => {
  const claim = openCase(41).g.interviews![0].claim;
  const seen = new Set<string>();
  let truthful = 0,
    flustered = 0;
  for (let n = 0; n < 400; n++)
    for (const fraud of ["", "Staged claim"]) {
      const pick = (key: number) => {
        const x = Math.sin(n * 91.7 + key * 47.3) * 43758.5453;
        return x - Math.floor(x);
      };
      const file = makeStory([], { ...claim, line: 0, fraud }, pick, true);
      const tone = (id: string) =>
        isGuarded(file.questions.find((q) => q.id === id)?.tone);
      const talk = tone("detail");
      if (!file.questions.find((q) => q.id === "timeline")!.tone) {
        assert.equal(file.bluff, undefined);
        continue;
      }
      const changed = ["timeline", "witness"].filter((id) => tone(id) !== talk);
      if (file.bluff) assert.deepEqual(changed, [file.bluff]);
      else {
        assert.ok(changed.length < 2);
        truthful++;
        flustered += changed.length;
      }
      if (!fraud) assert.equal(file.bluff, undefined);
      seen.add([talk, file.bluff ?? !!fraud].join());
      // Skilled investigators point to an answer that can be trusted.
      const lie = file.questions.find((q) => q.id === file.bluff);
      if (lie) assert.ok(!file.lead.includes(lie.prompt));
    }
  assert.equal(seen.size, 8);
  assert.ok(flustered / truthful > 0.15 && flustered / truthful < 0.35);
});

test("an extra turn costs money once and allows a complete file", () => {
  const { g } = openCase(41, false),
    c = g.interviews![0],
    id = c.claim.id;
  const ask = (question: string) => act(g, { kind: "askClaim", id, question });
  for (const question of ["detail", "timeline", "timelineCheck", "proof"])
    ask(question);
  assert.equal(c.asked.length, 3);
  const { cash, rng } = g;
  for (let i = 0; i < 2; i++) act(g, { kind: "extendClaim", id });
  const fee = g.y.items!.investigations;
  assert.equal(fee, Math.max(250, Math.round(c.claim.amount / 1000) * 50));
  assert.equal(g.cash, cash - fee);
  assert.equal(g.rng, rng);
  ask("proof");
  ask("witnessCheck");
  assert.equal(c.asked.length, 4);
  const copy = deserializeGame(serializeGame(g));
  assert.equal(copy.interviews![0].extra, 1);
  act(g, { kind: "decideClaim", id, verdict: "grant" });
  assert.equal(caseJudgement(c)!.grade, "supported");
  act(g, { kind: "extendClaim", id });
  assert.equal(g.y.items!.investigations, fee);
});

test("a streak raises earned bonuses to a cap and one poor file ends it", () => {
  const { g } = openCase(41, false);
  const template = structuredClone(g.interviews![0]);
  g.interviews = [];
  const close = (questions: string[]) => {
    const c = structuredClone(template);
    c.claim.id = g.interviews!.length + 9000;
    c.claim.day = g.day;
    g.interviews!.unshift(c);
    for (const question of questions)
      act(g, { kind: "askClaim", id: c.claim.id, question });
    act(g, { kind: "decideClaim", id: c.claim.id, verdict: "grant" });
    g.day += 365;
    return c.result!.effect!.renewal;
  };
  const full = ["proof", "timeline", "timelineCheck"];
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9);
  for (const bonus of [0.02, 0.03, 0.04, 0.05, 0.05]) near(close(full), bonus);
  assert.equal(caseStreak(g), 5);
  assert.equal(close([]), 0);
  assert.equal(caseStreak(g), 0);
  near(close(full), 0.02);
});
