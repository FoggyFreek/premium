import {
  complaintPressure,
  createAudit,
  insiderDays,
  insiderFineRate,
  inspectRecords,
} from "./audit";
import { clamp, random, type Params, world } from "./core";
import { detection, nextStep } from "./formulas";
import type { Game } from "./model";
import { complain, cost, news, reput } from "./posting";
import { capital, ratio, skill } from "./state";
import { fraudDown, fraudLevel } from "./systemStatus";
import { biased } from "./underwriting";

export function createRegulation(seed: number, p: Params) {
  return {
    ethics: p.ethics,
    step: p.mood,
    audit: createAudit(seed),
    complaints: 0,
    press: 0,
    whistle: 0,
    cooldown: 0,
    suspended: 0,
    weak: 0,
  };
}

export function reviewConduct(g: Game) {
  const { p, rules: r } = g;
  const crimes =
      world.illegal.filter(([k]) => r[k] || (k === "inside" && g.insideUsed))
        .length + Number(biased(r) || g.desk.discrimination),
    bad = world.traits.filter(([k]) => r[k]).length;
  g.insideUsed = false;
  g.desk.discrimination = false;
  g.ethics = clamp(g.ethics + 0.5 - bad - crimes * 2, 0, 100);
  if (g.policies) {
    // Attribute only the excess over the same month's fully supported book
    // to customer service. Keep the original complaint roll and total.
    const roll = random(g);
    const service = skill(g, 4);
    const conduct = Math.floor(roll * (bad + crimes) * 2);
    const count = Math.floor(
      roll * (bad + crimes + Math.max(0, 2 - service)) * 2,
    );
    for (let i = 0; i < count; i++)
      complain(g, i < conduct ? "conduct" : "service");
    reput(g, service * 0.15 - bad * 0.25);
  }
  g.press = g.press * 0.9 + (bad + crimes) * 0.055;
  g.whistle = random(g) < crimes * 0.025 ? 1 : 0;
  if (g.press > 1 && random(g) < 0.07) {
    reput(g, p.scandal);
    news(g, "Press scandal · Customer confidence falls");
  }
  const level = fraudLevel(g);
  if (fraudDown(g) || detection(p, level, skill(g, 2)) < p.easyThreshold)
    g.easy++;
  else g.easy = 0;
  const detectionRate =
    p.investigate *
    complaintPressure(g) *
    (1 - skill(g, 5) * p.compliance) *
    (1 + g.press * 0.1 + g.whistle);
  if (g.cooldown > 0) g.cooldown--;
  if (
    crimes &&
    !g.cooldown &&
    random(g) < 1 - Math.pow(1 - clamp(detectionRate), crimes)
  ) {
    g.step = nextStep(g.step);
    g.cooldown = Math.round(p.escalate);
    if (g.step >= 2)
      cost(
        g,
        g.annual * Math.min(p.fineHigh, p.fineLow * (g.step - 1)),
        "fines",
      );
    if (g.step >= 3) reput(g, p.scandal);
    if (g.step === 4) g.suspended = g.day + p.suspension;
    if (g.step === 5) g.ending = "Licence revoked";
    news(g, "Regulator · " + world.steps[g.step]);
  }
  auditCompany(g);
  g.weak =
    ratio(g) >= p.solvency &&
    ratio(g) <= p.takeover &&
    g.policies / p.population < p.small
      ? g.weak + 1
      : 0;
  if (g.weak >= p.weakMonths && !g.ending) g.ending = "Taken over";
}

function auditCompany(g: Game) {
  const final = g.day === g.p.years * 365;
  const days = final ? insiderDays(g) : 0;
  const fine = days
    ? Math.max(0, capital(g)) * Math.min(0.3, days * insiderFineRate)
    : 0;
  if (days && !g.ending) {
    cost(g, fine, "fines");
    news(g, "Final audit · Insider fine for " + days + " days of access");
  }
  const finding = inspectRecords(
    g,
    final ? { insiderDays: days, fine } : undefined,
  );
  if (finding) news(g, "Regulator audit · " + finding);
}
