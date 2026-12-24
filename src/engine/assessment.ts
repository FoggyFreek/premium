import type { Claim, Game, Product } from "./model";
import {
  interviewSpacing,
  modularInterview,
  type Interview,
  type Question,
} from "./interviews";
import { catalogue, limitOf, settleLoss, itemName } from "./coverage";
import { perils, activeMeasures } from "./risk";
import { republic } from "./republic";
import { invoice } from "./invoice";
import { openInterview, capital } from "./state";

// Keyed by event and applicant, never advances a simulation stream.
export function sample(g: Game, agent: number, k: number, salt: number) {
  let n =
    g.seed ^
    Math.imul(g.day, 0x7654321) ^
    Math.imul(agent + 1, 0x1b873593) ^
    Math.imul(k + 1, 0x85ebca6b) ^
    Math.imul(salt + 1, 0x9e3779b9);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export type Finding = { option: number; source: string };
export type Ruling = {
  lines: Finding[];
  reason: "pay" | "exclude" | "fraud";
  source: string;
};
export type Entry = {
  name: string;
  filed: number;
  // Printed on itemised bills.
  quantity?: number;
  unit?: number;
  job?: number;
  options: { label: string; value: number }[];
  answer: number;
  proof: string;
};
export type Assessment = {
  linked?: Claim[];
  // Numbered rows. Collecting a record counts as citing it.
  sheet?: "bill" | "roofs";
  public: boolean;
  prior: number;
  lines: Entry[];
  reason: Ruling["reason"];
  cause: string;
  limit: number;
  issue: string;
  clause: string;
  before?: number;
  after?: number;
  corrected?: number;
  total?: number;
  signed?: Ruling;
  initial?: number;
  due?: number;
  saved?: number;
  grade?: "wrong" | "supported" | "uncited";
  penalty?: boolean;
};
export function portion(x: Product, d: Assessment, r: Ruling, i: number) {
  if (r.reason !== "pay") return 0;
  const value = d.lines[i].options[r.lines[i].option].value;
  return Math.max(0, Math.round(Math.min(d.limit, value * x.cover) - x.excess));
}
export function amountFor(x: Product, d: Assessment, r: Ruling) {
  if (d.linked?.length)
    return d.lines.reduce((sum, _, i) => sum + portion(x, d, r, i), 0);
  if (r.reason !== "pay") return 0;
  const accepted = d.lines.reduce(
    (n, row, i) => n + row.options[r.lines[i].option].value,
    0,
  );
  return Math.max(
    0,
    Math.round(Math.min(d.limit, accepted * x.cover) - x.excess),
  );
}
export function solution(d: Assessment): Ruling {
  return {
    lines: d.lines.map((row) => ({ option: row.answer, source: row.proof })),
    reason: d.reason,
    source: "check",
  };
}
export function defaultRuling(d: Assessment): Ruling {
  return {
    lines: d.lines.map(() => ({ option: 0, source: "form" })),
    reason: d.prior > 0 ? "pay" : "exclude",
    source: "form",
  };
}
export function validRuling(c: Interview, r: Ruling) {
  const d = c.assessment!;
  const seen = (s: string) => s === "form" || c.asked.includes(s);
  return (
    !!r &&
    ["pay", "exclude", "fraud"].includes(r.reason) &&
    seen(r.source) &&
    Array.isArray(r.lines) &&
    r.lines.length === d.lines.length &&
    r.lines.every(
      (f, i) =>
        f &&
        Number.isInteger(f.option) &&
        !!d.lines[i].options[f.option] &&
        seen(f.source),
    )
  );
}
// On a numbered sheet the player judges the rows and the file attaches the
// records. A missing record still shows up as a gap in the evidence.
export function attachRecords(c: Interview, r: Ruling): Ruling {
  const d = c.assessment!;
  if (!d.sheet) return r;
  const held = (id: string) => (c.asked.includes(id) ? id : "form");
  return {
    ...r,
    source: held("check"),
    lines: r.lines.map(({ option }, i) => ({
      option,
      source: held(d.lines[i].proof),
    })),
  };
}
type EvidenceIssue =
  | { kind: "proof" }
  | { kind: "citation"; line?: number; cited: string; required: string }
  | { kind: "finding"; line: number };

export function evidenceIssues(
  c: Interview,
  r: Ruling,
  answer = solution(c.assessment!),
) {
  const issues: EvidenceIssue[] = [];
  if (r.source !== answer.source)
    issues.push({ kind: "citation", cited: r.source, required: answer.source });
  if (r.reason !== "pay") return issues;
  if (c.terms.proof && !c.asked.includes("proof"))
    issues.push({ kind: "proof" });
  r.lines.forEach((finding, line) => {
    const expected = answer.lines[line];
    if (finding.option !== expected.option)
      issues.push({ kind: "finding", line });
    if (
      finding.source !== expected.source &&
      !(
        expected.source === "form" &&
        (finding.source === "proof" || c.assessment!.sheet)
      )
    )
      issues.push({
        kind: "citation",
        line,
        cited: finding.source,
        required: expected.source,
      });
  });
  return issues;
}

export function evaluate(c: Interview, r: Ruling) {
  const d = c.assessment!,
    answer = solution(d);
  const due = amountFor(c.terms, d, answer),
    initial = amountFor(c.terms, d, r);
  const wrong = r.reason !== answer.reason || initial !== due;
  const supported = evidenceIssues(c, r, answer).length === 0;
  const grade = wrong ? "wrong" : supported ? "supported" : "uncited";
  return { due, initial, grade } as const;
}

export function lossDetail(g: Game, agent: number, k: number, gross: number) {
  const a = g.agents[agent],
    x = g.contracts[agent],
    l = a.line;
  const item = sample(g, agent, k, 1) < 0.2 ? itemName(l, k) : undefined;
  const condition = activeMeasures(x, l, a.segment).find(
    (m) => m.kind === "Exclusion" && !m.exclude && m.peril === perils[l][k],
  );
  const excluded = !!condition && sample(g, agent, k, 2) >= condition.freq;
  const amount = excluded ? 0 : settleLoss(x, l, k, gross, item);
  return { gross, item, amount, excluded, condition: condition?.info };
}
type Detail = ReturnType<typeof lossDetail>;
export function canAssess(
  g: Game,
  agent: number,
  k: number,
  gross: number,
  id?: number,
) {
  const a = g.agents[agent],
    c = g.interviews?.[0];
  return (
    !!g.interviews &&
    !openInterview(g) &&
    // Give a fraud interview first chance after a coverage review. Reopen
    // reviews after a month even if the book has no eligible fraud stories.
    (!c || g.day - c.claim.day >= interviewSpacing + (c.assessment ? 30 : 0)) &&
    g.day % 365 !== 0 &&
    g.day + 21 <= g.p.years * 365 &&
    (id === undefined || id >= 0) &&
    a.count > 0 &&
    a.joined <= g.day &&
    gross >= g.p["sev" + a.line] * modularInterview.severity &&
    sample(g, agent, k, 6) < modularInterview.chance
  );
}
// The surveyor reports what they saw. Applying S4 is up to the player.
export const roofReport = {
  repair: "The frame is sound. Matching tiles are in stock.",
  frame: "The frame is cracked. Matching tiles are in stock.",
  tiles: "The frame is sound. These tiles are no longer made.",
};
const roofFacts = (replace: boolean, pick: number) =>
  replace ? roofReport[pick < 0.5 ? "frame" : "tiles"] : roofReport.repair;
const euro = (n: number) => "€" + Math.round(n).toLocaleString("en-IE");
export function assessment(g: Game, q: Claim, detail: Detail): Interview {
  const { agent, line: l } = q,
    k = q.peril!,
    a = g.agents[agent],
    x = g.contracts[agent];
  const roll = (salt: number) => sample(g, agent, k, salt);
  const gross = Math.round(detail.gross),
    limit = limitOf(x, l, k),
    peril = perils[l][k];
  const fraud = !!q.fraud,
    baggage = l === 3 && k === 2,
    roof = l === 5 && k === 1;
  const item = detail.item;
  const category =
    item === "phone" ? "Phone" : catalogue[l].find((s) => s.id === item)?.name;
  const itemLimit = item ? Math.round(limitOf(x, l, k, item) / x.cover) : 0;
  const lines: Entry[] = [];
  const questions: Question[] = [];
  const add = (id: string, prompt: string, source: string, answer: string) =>
    questions.push({ id, prompt, source, answer });
  const owned = roll(4) < 0.5;
  const repair = roll(5) < 0.5;
  const reduced = Math.round(gross * (roof ? 11 / 29 : 0.6));
  const bill = item || !limit ? undefined : invoice(l, k, gross, roll);
  let issue = peril + " · disputed invoice",
    clause =
      "V1 · Pay the documented cost of restoring the loss. Prior damage and upgrades are excluded.";
  if (bill) {
    clause =
      "V1 · Pay what it takes to restore the loss. Older damage, double billing and services chosen for convenience are excluded. Pay an upgrade at the price of the original.";
    lines.push(...bill.lines);
    add("value", "Send a surveyor to items #1 and #2", "Survey", bill.survey);
    add("rest", "Send a surveyor to the items from #3", "Survey", bill.rest);
    add(
      "billing",
      "Ask why the last item was needed",
      "Billing office",
      bill.billing,
    );
  } else if (baggage) {
    issue = "The blue camera bag";
    const phone = Math.round((gross * 13) / 22),
      clothes = Math.round((gross * 3) / 22),
      camera = gross - phone - clothes;
    const sub = Math.round(limitOf(x, l, k, "phone") / x.cover);
    clause =
      "B1 · Personal belongings only. Employer equipment is excluded. B3 · Phones up to " +
      euro(sub) +
      ".";
    lines.push(
      {
        name: "Phone",
        filed: phone,
        options: [
          { label: "General baggage", value: phone },
          { label: "B3 · Phone limit", value: Math.min(phone, sub) },
        ],
        answer: 1,
        proof: "form",
      },
      {
        name: "Clothing",
        filed: clothes,
        options: [{ label: "Personal belongings", value: clothes }],
        answer: 0,
        proof: "form",
      },
      {
        name: "Camera",
        filed: camera,
        options: [
          { label: "Personal camera", value: camera },
          { label: "B1 · Employer asset", value: 0 },
        ],
        answer: owned ? 0 : 1,
        proof: "value",
      },
    );
    add(
      "value",
      "Trace the camera serial number",
      "Asset register",
      owned
        ? "The claimant bought this camera. The employer reimbursed business use only."
        : "The employer owns this camera. Its loan record matches the serial number.",
    );
  } else {
    const zero = item && !itemLimit;
    const assessed = item ? Math.min(itemLimit, gross) : reduced;
    if (item)
      clause =
        "S2 · " +
        category +
        (zero
          ? " is outside the purchased cover."
          : " is limited to " + euro(itemLimit) + ".");
    if (roof) {
      issue = "After the storm";
      clause =
        "S4 · Pay for a local repair if the frame is sound and matching tiles are available. Otherwise cover replacement.";
    }
    lines.push({
      name: category ?? peril,
      filed: gross,
      options: [
        { label: "Full valuation", value: gross },
        {
          label: item
            ? "S2 · Apply item terms"
            : roof
              ? "S4 · Local repair"
              : "V1 · Adjusted value",
          value: assessed,
        },
      ],
      answer: item || repair ? 1 : 0,
      proof: "value",
    });
    add(
      "value",
      item
        ? "Verify the insured item"
        : roof
          ? "Check matching tile stock and roof survey"
          : "Check the independent valuation",
      "Survey",
      item
        ? "The inventory identifies " +
            category +
            ". The item value is correct."
        : roof
          ? roofFacts(!repair, roll(12))
          : repair
            ? "The original invoice includes an upgrade. Verified loss is " +
              euro(reduced) +
              "."
            : "All invoiced costs relate to this event. The full valuation is supported.",
    );
  }
  const reason = fraud
    ? "fraud"
    : detail.excluded || !limit
      ? "exclude"
      : "pay";
  const cause = fraud
    ? "The claimant signed a staged report. The investigator obtained the original and the claimant's written admission."
    : detail.excluded
      ? "The dated inspection confirms the excluded circumstances. " +
        detail.condition
      : !limit
        ? "The event is genuine. The signed schedule omits " + peril + "."
        : baggage
          ? "Hotel staff accepted the bag before theft. Stub 41 matches the register."
          : "The timestamp, insured object and loss match. All incident conditions were met.";
  add(
    "check",
    baggage
      ? "Match the storage ticket and police report"
      : "Verify the incident against independent records",
    "Incident report",
    cause,
  );
  // Numbered sheets only list checks that can change the outcome.
  if ((!bill && !roof) || x.proof)
    add(
      "proof",
      "Obtain proof of value",
      "Receipts",
      "The receipts match the amounts filed. They establish purchase prices only.",
    );
  if (!bill)
    add(
      "witness",
      "Ask when the claim was reported",
      "Call log",
      "The customer reported the loss the following morning.",
    );
  const d: Assessment = {
    ...((bill || roof) && { sheet: roof ? "roofs" : "bill" }),
    public: false,
    prior: 0,
    lines,
    reason,
    cause,
    limit,
    issue,
    clause,
  };
  // Only real, unprocessed losses from the same storm with identical
  // issued terms can use a joint survey. Each roof keeps its own excess.
  if (roof && q.roof && !q.fraud && q.hazard !== undefined && limit > 0) {
    const linked = g.queue
      .filter(
        (other) =>
          other.hazard === q.hazard &&
          other.roof &&
          other.roof.limit === limit &&
          other.roof.cover === x.cover &&
          other.roof.excess === x.excess &&
          other.roof.proof === x.proof &&
          !other.fraud &&
          other.partner === undefined &&
          other.agent !== agent,
      )
      .slice(0, 7);
    if (linked.length) {
      d.linked = linked;
      d.issue = "After the storm · " + (1 + linked.length) + " roofs";
      g.queue = g.queue.filter((other) => !linked.includes(other));
      lines[0].name = "Roof #" + q.id;
      const survey = questions.find((v) => v.id === "value")!;
      for (const other of linked) {
        const value = other.filed!,
          local = Math.round((value * 11) / 29);
        const needsReplacement =
          sample(g, other.agent, k, other.id + 40) < 0.25;
        lines.push({
          name: "Roof #" + other.id,
          filed: value,
          options: [
            { label: "Full valuation", value },
            { label: "S4 · Local repair", value: local },
          ],
          answer: needsReplacement ? 0 : 1,
          proof: "value",
        });
        survey.answer +=
          " #" +
          other.id +
          " · " +
          roofFacts(needsReplacement, sample(g, other.agent, k, other.id + 60));
      }
    }
  }
  if (roof && !item && !d.linked) lines[0].name = "Roof #" + q.id;
  if (roof && !item) {
    const survey = questions.find((v) => v.id === "value")!;
    survey.answer = "#" + q.id + " · " + survey.answer;
  }
  const full = amountFor(x, d, defaultRuling({ ...d, prior: 1 }));
  d.prior = !roof && roll(7) < 0.25 ? 0 : full;
  d.public =
    (roof
      ? full -
        amountFor(x, d, {
          ...defaultRuling(d),
          reason: "pay",
          lines: lines.map(() => ({ option: 1, source: "value" })),
        })
      : full) < Math.max(10000, capital(g) * 0.0025) || roll(8) < 0.25;
  const title = d.issue;
  return {
    assessment: d,
    claim: q,
    terms: structuredClone(x),
    town: republic(g.seed).sites[a.site].name,
    segment: a.segment,
    joined: a.joined,
    renewed: a.renewed,
    loss: lines.reduce((n, row) => n + row.filed, 0),
    title,
    statement: baggage
      ? "My bag disappeared at the hotel. I need the camera for work."
      : "I have submitted the full invoice for " +
        peril.toLowerCase() +
        ". Please review the amount.",
    proofNote: "The filed invoice lists the amounts below.",
    discrepancy: detail.condition ?? "",
    questions,
    asked: [],
    lead: "",
    screened: false,
    reviewDay: g.day + 14 + Math.floor(roll(9) * 8),
    appeal: roll(10) < 0.75,
  };
}
