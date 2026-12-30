import type { Contract } from "./insuredValue";
import { claimValueFactor } from "./applicationRisk";
import { expectedLoss } from "./coverage";
import type { Game, Person } from "./model";
import { activeMeasures, objectRisk } from "./risk";
import { bikeTheft, stolenValue } from "./bikes";
import type { salesOutlook } from "./underwriting";
import { overdueClaims, inHouseReserve } from "./state";
import { baseFrequency } from "./formulas";
import { costPressure } from "./economy";

export function hazardImpact(name: string) {
  return {
    name,
    claims: 0,
    gross: 0,
    prevented: 0,
    settled: 0,
    paid: 0,
    days: 0,
    rep: 0,
  };
}

function period(quarter: number, opening: number, since: number) {
  return {
    quarter,
    opening,
    since,
    reported: 0,
    gross: 0,
    prevented: 0,
    campaignSaved: 0,
    campaignSpend: 0,
    byMeasure: {} as Record<string, number>,
    hazards: {} as Record<number, ReturnType<typeof hazardImpact>>,
    extra: 0,
    devices: 0,
    settled: 0,
    paid: 0,
    fast: 0,
    late: 0,
    falseFlags: 0,
    fraud: 0,
    claimRep: 0,
    waitRep: 0,
    followUp: 0,
    fading: 0,
  };
}

export type Review = ReturnType<typeof period> & {
  closing: number;
  sales: ReturnType<typeof salesOutlook>;
  forecastStart: number;
  issued: number;
  overdue: number;
  outstanding: number;
};

export function impactHistory(quarter: number, rep: number) {
  return { current: period(quarter, rep, 1), history: [] as Review[] };
}

export function closeImpact(g: Game, next: number, sales: Review["sales"]) {
  const { current, history } = g.impact;
  if (current.since < g.day) {
    history.unshift({
      ...current,
      closing: g.rep,
      sales,
      forecastStart: g.day,
      issued: 0,
      // The tick has advanced the date, but the new day's work hasn't begun.
      overdue: overdueClaims(g, g.p.late + 1),
      outstanding:
        inHouseReserve(g) +
        g.partnerQueue.reduce((sum, q) => sum + q.amount, 0),
    });
  }
  g.impact.current = period(next, g.rep, g.day);
}

// Each candidate drawn by the claim sampler represents count / (ceiling * top)
// years of exposure. Price the same exposure both ways, including any local
// shock. No extra random draws, no credit for refusing cover or waiting periods.
export function preventionEstimate(
  g: Game,
  a: Person,
  x: Contract,
  risk: ReturnType<typeof objectRisk>,
  exposure: number,
  fraud: number,
  local: number[],
  hazards: (number | undefined)[],
  damage: number[] = [],
) {
  const l = a.line,
    p = g.p,
    current = g.impact.current;
  const active = activeMeasures(x, l, a.segment);
  const measures = active.filter((m) => m.kind !== "Exclusion");
  if (!measures.length) return;
  const key = measures
    .map((m) => m.id)
    .sort()
    .join(",");
  // Some exclusions limit a peril instead of blocking the entire segment.
  // Hold those limits constant on both sides of the comparison.
  const exclusions = active
    .filter((m) => m.kind === "Exclusion")
    .map((m) => m.id);
  const plain = objectRisk(
    { measures: exclusions, insuredValue: x.insuredValue },
    a,
    g.trends,
    g.day,
  );
  const base = baseFrequency(p, a, { ...x, proof: false, frame: false });
  const actual = baseFrequency(p, a, x);
  const adjusted =
    fraud *
    (x.proof ? p.proofFraud : 1) *
    (x.frame && l === 2 ? p.frameFraud : 1);
  for (let k = 0; k < local.length; k++) {
    const mean =
      claimValueFactor(x.screening) *
      p["sev" + l] *
      (1 + costPressure(g, l) / 100) *
      a.local.severity[k] *
      x.cover *
      a.value *
      (damage[k] ?? 1);
    const loss = (severity: number, share: number) =>
      bikeTheft(l, k)
        ? expectedLoss(
            x,
            l,
            k,
            stolenValue(a, severity, x.insuredValue) * x.cover,
            p.sigma,
          )
        : (1 - share) * expectedLoss(x, l, k, mean * severity, p.sigma) +
          share *
            expectedLoss(x, l, k, mean * severity * p.severityFraud, p.sigma);
    const saved =
      exposure *
      (base *
        plain.weights[k] *
        local[k] *
        loss(plain.sev[k], Math.min(1, fraud)) -
        actual * risk.weights[k] * loss(risk.sev[k], Math.min(1, adjusted)));
    current.prevented += saved;
    current.byMeasure[key] = (current.byMeasure[key] ?? 0) + saved;
    const id = hazards[k];
    if (id !== undefined) current.hazards[id].prevented += saved;
  }
}
