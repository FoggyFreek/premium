// Issuing policies and keeping the book totals in step with them.
import { recordActivity, type ActivityDay } from "./activity";
import { trackBook, trackLapse, trackNew } from "./analytics";
import {
  applicationRisk,
  conditionFee,
  staffCheckFee,
  type Screening,
  unpaidRate,
} from "./applicationRisk";
import { clamp } from "./core";
import { collectionFee } from "./formulas";
import { issueContract } from "./insuredValue";
import type { Game, Person, Product } from "./model";
import { moduleBook } from "./moduleBook";
import { rivalOptions } from "./rivals";
import { policyYear } from "./performance";
import { complain, cost, reput } from "./posting";
import { documentCost } from "./processing";
import { deviceCost } from "./risk";
import { operationsPaused } from "./systemStatus";
import {
  autoConditions,
  checksLeft,
  expire,
  manualThreshold,
  record,
  reviewBatch,
  reviewDays,
  screen,
  type Request,
} from "./underwriting";

export function createPolicyBook() {
  return {
    book: [] as number[],
    activityDays: undefined as ActivityDay[] | undefined,
    policies: 0,
    annual: 0,
    fees: 0,
    // Parts of fees that are not broker commission.
    feeSplit: { devices: 0, partners: 0 } as {
      devices: number;
      partners: number;
      unpaid?: number;
    },
    // Liability policy counts delegated for binding and settlement, then legal work units.
    legal: {
      bound: 0,
      delegated: 0,
      credit: 0,
      internal: 0,
      external: 0,
      partner: 0,
    },
    exposure: 0,
  };
}

export function adjustBook(
  g: Game,
  a: Person,
  sign: number,
  through = g.day - 1,
  terms?: Product,
  screening?: Screening,
) {
  if (sign > 0) {
    g.contracts[a.id] = issueContract(a, terms ?? g.products[a.line]!);
    if (screening) g.contracts[a.id].screening = screening;
  }
  const held = g.contracts[a.id],
    devices = deviceCost(held, a.line, a.segment);
  if (sign < 0) {
    const term = policyYear(g, a, through);
    a.priorEarned = term.earned;
    a.priorDays = term.policyDays;
    delete g.contracts[a.id];
  }
  const n = sign * a.count;
  if (held?.modules) moduleBook(g, a, held, n);
  trackBook(g, a, n, held);
  const unpaid = n * a.premium * unpaidRate(held.screening);
  if (unpaid) g.feeSplit.unpaid = (g.feeSplit.unpaid ?? 0) + unpaid;
  g.fees += n * devices + unpaid;
  g.feeSplit.devices += n * devices;
  // Partner policies pay the agreement's commission; delegated work leaves your teams.
  if (held?.partner !== undefined) {
    const fee = n * a.premium * (held.commission ?? 0);
    g.fees += fee;
    g.feeSplit.partners += fee;
    g.partnerFees[held.partner] = (g.partnerFees[held.partner] ?? 0) + fee;
    if (a.line === 7) {
      if (held.bind) g.legal.bound += n;
      if (held.settles) g.legal.delegated += n;
    }
    if (held.bind) g.delegated[0] += n;
    if (held.settles) g.delegated[1] += n * g.p["freq" + a.line];
  }
  g.annual += a.premium * n;
  g.policies += n;
  const line = g.lines[a.line];
  line.active += n;
  line.annual = line.active ? line.annual + n * a.premium : 0;
  g.exposure += n * g.p["freq" + a.line];
  if (a.channel && held?.partner === undefined)
    g.fees += n * a.premium * g.p.commission;
}

function checkAutomatically(g: Game, q: Request) {
  if (q.count > checksLeft(g)) return false;
  const week = reviewBatch(g.day);
  if (g.desk.checks?.week !== week) g.desk.checks = { week, used: 0 };
  g.desk.checks.used += q.count;
  q.condition = true;
  q.automated = true;
  return true;
}

// Pending is in arrival order. Only weekly overflow has a reviewDay.
export function processOverflow(g: Game, start: number) {
  if (
    !g.desk.pending.length ||
    !autoConditions(g) ||
    g.suspended > g.day ||
    operationsPaused(g) ||
    !checksLeft(g)
  )
    return;
  g.desk.pending = g.desk.pending.filter((q) => {
    if (
      q.reviewDay === undefined ||
      g.day >= q.reviewDay + reviewDays ||
      (q.terms.partner === undefined && !g.products[g.agents[q.agent].line]) ||
      !checkAutomatically(g, q)
    )
      return true;
    issue(g, q, start);
    return false;
  });
}

// Your acceptance rules decide: issue, refer to the desk or decline.
export function underwrite(g: Game, a: Person, q: Request, renewal: boolean) {
  if (!renewal && operationsPaused(g)) return false;
  const result = screen(a, g.rules, renewal);
  q.reason = result.reason;
  if (!renewal && result.mode === 0 && applicationRisk(a, false)) {
    const week = reviewBatch(g.day);
    if (autoConditions(g)) {
      if (!checkAutomatically(g, q)) q.reviewDay = week;
    } else if (!g.teams[0].count && g.policies >= manualThreshold)
      q.reviewDay = week;
  }
  if (result.mode === 0 && q.reviewDay === undefined) {
    issue(g, q, g.day);
    return true;
  }
  if (result.mode !== 2) g.desk.pending.push(q);
  else {
    record(g, q, "Declined");
    if (result.bias) {
      g.desk.discrimination = true;
      g.desk.biased += q.count;
      g.audit.evidence.excluded += q.count;
      complain(g, "conduct");
      g.ethics = clamp(g.ethics - 0.2, 0, 100);
    }
  }
  return false;
}

// Partner transfers and partner-bound policies skip the acceptance desk log.
export function issue(g: Game, q: Request, start: number, log = true) {
  const a = g.agents[q.agent];
  // Delegated binding and acquired portfolios keep the partner’s own screening.
  const screening = log
    ? applicationRisk(
        a,
        !!q.condition,
        q.renewal ? autoConditions(g) : q.automated,
      )
    : undefined;
  const review = g.impact.history[0];
  if (
    review &&
    q.terms.partner === undefined &&
    g.day < review.forecastStart + 90
  )
    review.issued += q.count;
  if (!q.renewal) {
    if (log) cost(g, q.count * documentCost(g, a.line), "documents");
    a.slot = g.book.length;
    g.book.push(a.id);
    a.joined = start;
    if (screening?.condition)
      cost(g, (q.automated ? staffCheckFee : conditionFee) * q.count, "checks");
    const fee = screening?.condition ? 0 : collectionFee(a, q.count);
    if (fee) cost(g, fee, "arrears");
  } else {
    g.lines[a.line].renewals += a.count;
    recordActivity(g, a, "renewal", a.count);
  }
  a.renewed = start;
  a.owner = 0;
  a.years++;
  a.count = q.count;
  a.premium = q.premium;
  adjustBook(g, a, 1, g.day - 1, q.terms, screening);
  if (!q.renewal) trackNew(g, a);
  if (log) record(g, q, "Accepted");
}

// Renewals can remove a household in constant time. Its contract and totals
// have already been released by adjustBook, including for partner renewals.
export function removeBookSlot(g: Pick<Game, "book" | "agents">, a: Person) {
  const last = g.book.pop()!;
  if (last !== a.id) {
    g.book[a.slot] = last;
    g.agents[last].slot = a.slot;
  }
  a.slot = -1;
}

// A product retirement is a bulk removal. Preserve the order of survivors.
export function retireProduct(g: Game, line: number) {
  if (g.products[line]) {
    const { p } = g;
    expire(g, line);
    reput(g, -p.retire);
    g.book = g.book.filter((i) => {
      const x = g.agents[i];
      // Partner books keep their own terms until renewal.
      if (x.line !== line || g.contracts[i]?.partner !== undefined) return true;
      trackLapse(g, x, x.count);
      adjustBook(g, x, -1, g.day);
      x.owner = rivalOptions(g, x).competitor;
      x.count = 0;
      x.years = 0;
      return false;
    });
  }
  g.book.forEach((id, slot) => (g.agents[id].slot = slot));
}
