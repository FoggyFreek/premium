import { damageFactor, fileLoss, reportIncidents } from "./claims";
import { incidentLosses, incidents } from "./concentration";
import { clamp, events, random, stream, streamSeed, world } from "./core";
import { hazardImpact } from "./impact";
import { marketImpact } from "./marketNews";
import type { ActionOf, Game } from "./model";
import { cost, news, reput } from "./posting";
import { hazardDay, republic, type Hazard, type Republic } from "./republic";
import { trendTemplates } from "./risk";
import { hazardDuration } from "./seasonality";
import { weatherPower } from "./temperature";

function respond(
  g: Game,
  id: number,
  choice: number,
  automatic = false,
): boolean {
  const index = g.cards.findIndex((c) => c.id === id);
  if (index < 0 || !events.choices[choice]) return false;
  const c = g.cards.splice(index, 1)[0],
    card = events.cards[c.type],
    effect = events.choices[choice];
  cost(g, effect.cost * g.p.responseCost * card.impact, "responses");
  reput(g, effect.rep * card.impact);
  g.ethics = clamp(g.ethics + effect.ethics, 0, 100);
  if (choice === 2) g.press += 0.2;
  if (!automatic) news(g, c.title + " — " + card.options[choice]);
  return true;
}

export function respondToCard(g: Game, a: ActionOf<"respond">): boolean {
  const card = g.cards.find((c) => c.id === a.id);
  if (
    card &&
    a.remember &&
    !events.cards[card.type].emergency &&
    events.choices[a.choice]
  )
    g.standing[card.type] = { choice: a.choice, uses: 0 };
  return respond(g, a.id, a.choice);
}

export function forgetResponse(g: Pick<Game, "standing">, type: number) {
  if (!g.standing[type]) return false;
  delete g.standing[type];
  return true;
}

export function reinforceEvent(g: Game, a: ActionOf<"reinforce">): boolean {
  const { p } = g;
  const card = g.cards.find((c) => c.id === a.id);
  if (card?.hazard === undefined) return false;
  const event = g.active.find((e) => e.hazard === card.hazard);
  if (!event || event.reinforced || event.end <= g.day + 1) return false;
  cost(g, p.responseCost * events.cards[card.type].impact, "responses");
  event.reinforced = true;
  g.cards.splice(g.cards.indexOf(card), 1);
  news(g, card.title + " — Temporary claim handler assigned");
  return true;
}

function raiseCard(
  g: Game,
  type: number,
  title = events.cards[type].title,
  hazard?: number,
) {
  g.cards.push({
    hazard,
    id: ++g.serial,
    type,
    title,
    day: g.day,
    due: g.day + Math.round(g.p.deadline),
  });
  // Routine requests already have a countdown beside the feed. Keep their
  // outcomes in the archive without pushing out other news on arrival.
  if (events.cards[type].emergency) news(g, title + " · Response requested");
  else if (g.standing[type]) {
    const instruction = g.standing[type];
    respond(g, g.serial, instruction.choice, true);
    instruction.uses++;
  }
}

function shock(g: Game, i: number) {
  const { p } = g,
    [kind, name] = events.shocks[i],
    area = Math.floor(random(g) * 4);
  if (kind === "conflict")
    g.active.push({ kind, area, end: g.day + p.conflictDays });
  const changes: Record<string, number[]> = {
    conflict: [
      0.01,
      0,
      0.04,
      p.conflictDefence,
      p.conflictTech,
      -0.02,
      0.02,
      -0.03,
    ],
    oil: [-0.01, 0.04, p.oilFossil, 0, p.oilTech, -0.05, 0, -0.02],
    climate: [0, p.climateGreen, p.climateFossil, 0, 0.02, 0.03],
  };
  if (kind === "crash") g.shockYears++;
  const moves = g.stocks.map((_, j) =>
    kind === "crash"
      ? (p.crashLow + random(g) * (p.crashHigh - p.crashLow)) *
        [0.1, 1, 0.95, 0.8, 1.1, 0.65, 0.6, 1][j]
      : changes[kind]?.[j] || 0,
  );
  const articles: Record<string, string> = {
    conflict:
      "Conflict in " +
      world.cities[area].label +
      " lifts defence orders and disrupts technology suppliers. Insurers expect more travel claims.",
    oil: "A supply squeeze sends crude prices higher. Producers gain as utilities and technology firms face higher energy bills.",
    climate:
      "A new climate agreement draws investment into clean power and grid upgrades. Fossil producers lose ground.",
    crash:
      "Selling spreads across the exchange. Investors favour the relative safety of bonds as shares fall across every industry.",
  };
  marketImpact(g, name, moves, articles[kind]);
  raiseCard(g, events.cards.length - 1, name);
}

// Hazards from the republic's calendar, by game day.
const calendars = new WeakMap<Republic, Map<number, Hazard[]>>();
function calendar(rep: Republic) {
  let days = calendars.get(rep);
  if (!days) {
    days = new Map();
    for (const h of rep.hazards) {
      const d = hazardDay(h);
      if (d >= 1) days.set(d, [...(days.get(d) ?? []), h]);
    }
    calendars.set(rep, days);
  }
  return days;
}

// A storm, flood, theft wave or wildfire strikes the settlements the calendar names.
function strike(g: Game, rep: Republic, h: Hazard) {
  const p = g.p;
  const power = weatherPower(rep, g.day, h);
  g.active.push({
    kind: h.kind,
    area: h.area,
    end: g.day + hazardDuration(p, h),
    sites: h.sites,
    power,
    hazard: h.id,
  });
  if (h.kind === "storm" || h.kind === "flood") {
    g.shockYears++;
    marketImpact(
      g,
      h.name,
      [0, 0, 0, 0, 0, -0.01, 0, -0.025],
      (h.kind === "storm" ? "Storm damage" : "Flooding") +
        " in " +
        world.cities[h.area].label +
        " puts homes and power lines at risk. Property and utility shares fall as insurers prepare for claims.",
    );
  } else if (h.kind === "fire") {
    marketImpact(g, h.name, [0, 0, 0, 0, 0, -0.004, 0, -0.008]);
  }
  const intensity = damageFactor(power, p.catSeverity ?? 0);
  const warning =
    intensity >= 4 ? "Extreme · " : intensity >= 2 ? "Severe · " : "";
  const worst = [...h.sites]
    .sort((a, b) => h.homes[h.sites.indexOf(b)] - h.homes[h.sites.indexOf(a)])
    .slice(0, 2)
    .map((s) => rep.sites[s].name);
  raiseCard(
    g,
    events.cards.length - 1,
    h.kind === "theft"
      ? "Theft wave · " + world.cities[h.area].label
      : h.kind === "fire"
        ? warning + h.name
        : warning + h.name + " · " + worst.join(", "),
    h.id,
  );
}

export function advanceEvents(g: Game, dayOfYear: number) {
  const { p, day } = g;
  stream(g, 2);
  if (!dayOfYear) g.ring = random(g) < p.ring;
  g.active = g.active.filter((e) => e.end > day);
  for (const c of [...g.cards])
    if (c.due <= day) respond(g, c.id, events.cards[c.type].default);
  stream(g, 3);
  if (day >= g.nextCard) {
    raiseCard(g, Math.floor(random(g) * (events.cards.length - 1)));
    g.nextCard =
      day +
      Math.max(
        1,
        Math.round(((0.65 + 0.7 * random(g)) * 365) / (p.cards * p.minutes)),
      );
  }
  for (let i = 0; i < events.shocks.length; i++) {
    stream(g, 4, i);
    if (random(g) < p[events.shocks[i][0]] / 365) shock(g, i);
  }
}

export function advanceHazards(g: Game) {
  const day = g.day;
  reportIncidents(g);
  stream(g, 5);
  const rep = republic(g.seed);
  for (const h of calendar(rep).get(day) ?? []) strike(g, rep, h);
  for (const e of g.active) {
    if (e.hazard === undefined || e.incident) continue;
    g.impact.current.hazards[e.hazard] ??= hazardImpact(
      rep.hazards[e.hazard].name,
    );
  }
  for (const e of incidents(g, rep)) {
    g.active.push(e);
    g.impact.current.hazards[e.hazard] = hazardImpact(e.incident);
    raiseCard(g, events.cards.length - 1, e.incident, e.hazard);
    // Spread cancellations uniformly. Other incidents favour prompt reports.
    // Shorten the window at campaign end so every loss reaches the final accounts.
    const dates = { rng: streamSeed(g, 15, e.hazard) };
    const days = Math.min(e.end - day, g.p.years * 365 - day + 1);
    incidentLosses(g, e, (a, peril, severity) => {
      const first = random(dates);
      const second = random(dates);
      const delay = Math.floor(
        days * (e.kind === "epidemic" ? first : Math.min(first, second)),
      );
      fileLoss(g, a, peril, severity, 1, false, e.hazard, delay);
    });
  }
}

export function announceTrends(g: Game) {
  for (const t of g.trends)
    if (
      !t.announced &&
      g.day >= t.start &&
      (g.products[t.line] || g.lines[t.line].active)
    ) {
      t.announced = true;
      news(g, "Press · " + trendTemplates[t.template].news);
    }
}
