import {
  type Game,
  type Person,
  type Claim,
  type Action,
  type Product,
  world,
  events,
  standard,
  snapRegion,
  random,
  normal,
  clamp,
  skill,
  claimDetection,
  balance,
  required,
  create,
} from "./model";
import { changeReserve, policyYear } from "./performance";
import { expire, record, screen, type Request } from "./underwriting";
import { sign, decline, terminate } from "./partners";
import {
  trackBook,
  trackLapse,
  trackNew,
  runningStudies,
  studyLength,
  monthOf,
  LINES,
  sameFocus,
} from "./analytics";
import { deviceCost, flagMeasure, measureById } from "./risk";
export const news = (g: Game, message: string) => {
  g.news.unshift(message);
  g.news.length = Math.min(12, g.news.length);
};
export const reput = (g: Game, delta: number) => {
  g.rep = clamp(g.rep + delta, g.p.reputationMin, g.p.reputationMax);
};
// Item is a cost category from engine/statement.ts, or a split across several.
export const cost = (
  g: Game,
  n: number,
  item: string | Record<string, number>,
) => {
  g.y.costs += n;
  g.cash -= n;
  if (g.month) g.month.c += n;
  const items = (g.y.items ??= {});
  if (typeof item === "string") items[item] = (items[item] ?? 0) + n;
  else for (const k in item) items[k] = (items[k] ?? 0) + item[k];
};
export function complain(g: Game) {
  g.complaints++;
  reput(g, g.p.complaint);
}
export function adjustBook(
  g: Game,
  a: Person,
  sign: number,
  through = g.day - 1,
  terms?: Product,
) {
  if (sign > 0) g.contracts[a.id] = { ...(terms ?? g.products[a.line]!) };
  const held = g.contracts[a.id],
    devices = deviceCost(held, a.line, a.segment);
  if (sign < 0) {
    const term = policyYear(g, a, through);
    a.priorEarned = term.earned;
    a.priorDays = term.policyDays;
    delete g.contracts[a.id];
  }
  const n = sign * a.count;
  trackBook(g, a, n, held);
  g.fees += n * devices;
  g.feeSplit.devices += n * devices;
  // Partner policies pay the agreement's commission; delegated work leaves your teams.
  if (held?.partner !== undefined) {
    const fee = n * a.premium * (held.commission ?? 0);
    g.fees += fee;
    g.feeSplit.partners += fee;
    g.partnerFees[held.partner] = (g.partnerFees[held.partner] ?? 0) + fee;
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
// Your acceptance rules decide: issue, refer to the desk or decline.
export function underwrite(g: Game, a: Person, q: Request, renewal: boolean) {
  const result = screen(a, g.rules, renewal);
  q.reason = result.reason;
  if (result.mode === 0) {
    issue(g, q, g.day);
    return true;
  }
  if (result.mode === 1) g.desk.pending.push(q);
  else {
    record(g, q, "Declined");
    if (result.bias) {
      g.desk.discrimination = true;
      g.desk.biased += q.count;
      complain(g);
      g.ethics = clamp(g.ethics - 0.2, 0, 100);
    }
  }
  return false;
}
// Partner transfers and partner-bound policies skip the acceptance desk log.
export function issue(g: Game, q: Request, start: number, log = true) {
  const a = g.agents[q.agent];
  if (!q.renewal) {
    a.slot = g.book.length;
    g.book.push(a.id);
    a.joined = start;
    if (a.missed >= 2) cost(g, 25 * q.count, "arrears");
  } else g.lines[a.line].renewals += a.count;
  a.renewed = start;
  a.owner = 0;
  a.years++;
  a.count = q.count;
  a.premium = q.premium;
  adjustBook(g, a, 1, g.day - 1, q.terms);
  if (!q.renewal) trackNew(g, a);
  if (log) record(g, q, "Accepted");
}
export function settle(g: Game, q: Claim, choice = "Auto") {
  const { p, rules: r } = g,
    a = g.agents[q.agent],
    fraud = !!q.fraud,
    age = g.day - q.day;
  // A partner with claims authority settles on its own standards.
  const agent = choice === "Partner" ? world.partners[q.partner!] : null;
  changeReserve(g, a, -q.amount);
  q.paid = 0;
  const strict = agent ? 0 : (r.strict - 50) / 100;
  const chance = agent ? agent.claims.detect : claimDetection(g);
  const flag =
    choice === "Investigate" ||
    ((choice === "Auto" || !!agent) &&
      random(g) <
        (fraud ? chance : p.falseFlag * (agent ? 0.5 : 1 + strict * 1.9)));
  if (choice === "Investigate") cost(g, p.audit, "investigations");
  const abuse =
    choice === "Auto" &&
    ((r.deny && random(g) < p.denial) || (r.accuse && random(g) < p.mislabel));
  if ((flag && fraud) || abuse) {
    if (flag && fraud && !abuse) a.caught++;
    q.status = abuse ? "Refused" : "Fraud caught";
    if (!fraud) {
      complain(g);
      a.service = -0.5;
    }
  } else {
    if (flag) {
      reput(g, p.falseLoss);
      a.service = -0.1;
    }
    const paid =
      Math.round(
        q.amount *
          (agent ? agent.claims.leakage : r.hide ? 1 - p.exclusion : 1) *
          100,
      ) / 100;
    q.paid = paid;
    a.ytdPaid += paid;
    g.lines[q.line].paid += paid;
    g.y.claims += paid;
    g.cash -= paid;
    a.paid += paid;
    q.status = flag ? "Cleared & paid" : "Paid";
    if (!fraud) {
      if (age <= p.rush) {
        reput(g, p.fast);
        a.service = p.serviceFast;
      }
      if (age > p.late) {
        reput(g, p.slow);
        a.service = p.serviceLate;
        if (random(g) < 0.12) complain(g);
      }
    }
  }
  g.recent.unshift(q);
  if (g.recent.length > 80) g.recent.pop();
}
export function respond(g: Game, id: number, choice: number) {
  const index = g.cards.findIndex((c) => c.id === id);
  if (index < 0) return;
  const c = g.cards.splice(index, 1)[0],
    card = events.cards[c.type],
    effect = events.choices[choice];
  cost(g, effect.cost * g.p.responseCost * card.impact, "responses");
  reput(g, effect.rep * card.impact);
  g.ethics = clamp(g.ethics + effect.ethics, 0, 100);
  if (choice === 2) g.press += 0.2;
  news(g, c.title + " — " + card.options[choice]);
}
// Province price factors in 5% steps; none when every province is at 1.
function regionsOf(regions?: number[]) {
  const r = world.cities.map((_, i) => snapRegion(regions?.[i] ?? 1));
  return r.some((v) => v !== 1) ? r : undefined;
}
export function act(g: Game, a: Action) {
  const { p } = g;
  if (g.ending) return;
  if (a.kind === "tune") {
    const spec = balance.values[a.key as keyof typeof balance.values];
    if (spec && Number.isFinite(a.value))
      p[a.key] = clamp(a.value, spec.min, spec.max);
    if (g.office < 0) Object.assign(g, create(g.seed, p));
    return;
  }
  if (a.kind === "office" && g.office === -1) {
    const price = p["office" + a.city];
    if (price > g.cash) return;
    g.office = a.city;
    g.cash -= price;
    g.teams.forEach((t) => (t.skill = world.cities[a.city].talent));
    for (let i = 0; i < p.products; i++) g.products[i] = standard(p, i);
    news(
      g,
      "Headquarters established in " +
        world.cities[a.city].name +
        " · Launch a product to start selling",
    );
    return;
  }
  if (g.office < 0) return;
  switch (a.kind) {
    case "product": {
      const { line } = a;
      let { value } = a;
      if (!value && g.products[line]) {
        expire(g, line);
        reput(g, -p.retire);
        g.book = g.book.filter((i) => {
          const x = g.agents[i];
          // Partner books keep their own terms until renewal.
          if (x.line !== line || g.contracts[i]?.partner !== undefined)
            return true;
          trackLapse(g, x, x.count);
          adjustBook(g, x, -1, g.day);
          x.owner = 1;
          x.count = 0;
          x.years = 0;
          return false;
        });
      }
      if (!value) g.book.forEach((id, slot) => (g.agents[id].slot = slot));
      news(
        g,
        world.lines[line] +
          " · " +
          (value
            ? g.products[line]
              ? "Terms updated"
              : "Now on sale"
            : "Retired"),
      );
      // Only measures an analyst has unlocked (or already in the terms) can be used.
      const before = g.products[line]?.measures ?? [];
      const after = (value?.measures ?? []).filter(
        (id, i, all) =>
          all.indexOf(id) === i &&
          measureById.get(id)?.line === line &&
          (g.unlocked.includes(id) || before.includes(id)),
      );
      if (value) {
        const { regions, ...terms } = value;
        const priced = regionsOf(regions);
        value = { ...terms, measures: after, ...(priced && { regions: priced }) };
        for (const flag of ["proof", "wait", "frame"] as const) {
          const m = flagMeasure(line, flag);
          value[flag] = !!m && after.includes(m.id);
        }
      }
      for (const id of new Set([...before, ...after]))
        if (before.includes(id) !== after.includes(id))
          g.measureLog.push({ day: g.day, line, id, on: after.includes(id) });
      g.products[line] = value ? { ...value } : null;
      break;
    }
    case "region": {
      const x = g.products[a.line];
      if (!x || x.partner !== undefined || !world.cities[a.area]) break;
      const regions = world.cities.map((_, i) => x.regions?.[i] ?? 1);
      regions[a.area] = snapRegion(a.value);
      const { regions: _, ...terms } = x,
        priced = regionsOf(regions);
      g.products[a.line] = { ...terms, ...(priced && { regions: priced }) };
      break;
    }
    case "study": {
      const { focus, metric } = a;
      const analysts = g.teams[3].count,
        running = runningStudies(g);
      if (
        !analysts ||
        running.length >= analysts ||
        g.cash < p.studyFee ||
        focus.line < -1 ||
        focus.line >= LINES ||
        a.from > a.to ||
        a.to > monthOf(g.day) ||
        running.some((s) => s.metric === metric && sameFocus(s.focus, focus))
      )
        break;
      if (p.studyFee) cost(g, p.studyFee, "studies");
      g.studies.push({
        id: ++g.serial,
        focus: { ...focus },
        metric,
        from: a.from,
        to: a.to,
        day: g.day,
        due: g.day + studyLength(p, skill(g, 3)),
        done: false,
      });
      news(g, "Data room · Analysts start a study");
      break;
    }
    case "rule":
      if (a.key === "inside" && a.value) g.insideUsed = true;
      g.rules[a.key] = a.value;
      break;
    case "staff": {
      const t = g.teams[a.team];
      if (a.delta > 0)
        t.skill =
          (t.skill * t.count + world.cities[g.office].talent * a.delta) /
          (t.count + a.delta);
      t.count = Math.max(0, t.count + a.delta);
      break;
    }
    case "system":
      if (g.level < 5) {
        const credit = g.level ? p["fraud" + g.level] : 0;
        const due = p["fraud" + (g.level + 1)] - credit;
        if (g.cash >= due) {
          g.level++;
          cost(g, due, "fraudSystem");
        }
      }
      break;
    case "trade": {
      const s = g.stocks[a.sector],
        amount = clamp(
          a.amount,
          -s.units * s.price,
          Math.max(0, g.cash - required(g)),
        );
      s.units = Math.max(0, s.units + amount / s.price);
      g.cash -= amount;
      break;
    }
    case "respond":
      respond(g, a.id, a.choice);
      break;
    case "decide": {
      const index = g.desk.pending.findIndex((q) => q.id === a.id);
      if (index < 0) break;
      const q = g.desk.pending[index];
      if (
        a.accept &&
        (g.suspended > g.day ||
          (q.terms.partner === undefined &&
            !g.products[g.agents[q.agent].line]))
      )
        break;
      g.desk.pending.splice(index, 1);
      if (a.accept) issue(g, q, g.day + 1);
      else record(g, q, "Declined");
      break;
    }
    case "claim": {
      const i = g.queue.findIndex((q) => q.id === a.id);
      if (i >= 0) settle(g, g.queue.splice(i, 1)[0], a.choice);
      break;
    }
    case "terminate":
      if (!world.partners[a.id]?.migration) terminate(g, a.id);
      break;
    case "analyse":
    case "decline":
    case "accept": {
      const o = g.offers[a.id],
        info = world.partners[a.id];
      if (!o || o.arrives > g.day || o.state !== "pending") break;
      if (a.kind === "analyse") {
        if (
          !g.teams[3].count ||
          o.analysis ||
          o.estimate ||
          g.cash < p.analysisFee
        )
          break;
        cost(g, p.analysisFee, "analysis");
        o.analysis = Math.ceil((p.analysisDays * 3) / Math.max(1, skill(g, 3)));
      } else if (a.kind === "accept") sign(g, a.id, a.services);
      else {
        decline(g, a.id);
        news(g, info.name + " · Offer declined");
      }
      break;
    }
  }
}
export function finishAnalysis(g: Game, i: number) {
  const o = g.offers[i];
  o.estimate = clamp(
    o.loss + (normal(g) * g.p.diligence) / Math.max(1, skill(g, 3)),
    0.1,
    2,
  );
  news(g, world.partners[i].name + " · Analysis ready");
}
