import { game as g, resetGame } from "./fixture";
import { salary } from "../../src/engine/markets";
import {
  bonus,
  efficiency,
  ictTeam,
  isSprint,
  PAYDOWN,
  projectById as project,
  upkeep,
  weeksOf,
} from "../../src/engine/systems";
import { money } from "../../src/lib/format";

// A scripted walkthrough, isolated from the game clock. Only R&D expenses run.
export let state;
export function scenario(mode) {
  resetGame(mode === "Current UI");
  state = {
    mode,
    selected: "instant",
    active: "claimsapp",
    work: 12,
    extra: 0,
    queue: ["mfa", "rules", "databank"],
    news: "Ticket system delivered · Digital claims intake is in development.",
  };
  if (mode === "Setback") {
    g.day += 28;
    g.cash -= 28 * (payroll() + upkeep(g) / 365);
    state.work = 18;
    state.extra = 14;
    state.news =
      "Digital claims intake failed testing. Delivery moves back 2 weeks. No new fee.";
  }
  if (mode === "Maintenance" || mode === "Low cash") {
    state.active = null;
    state.work = 0;
    state.selected = "portal";
    if (mode === "Maintenance") {
      state.queue = [];
      state.selected = "refactor0";
      g.rd.systems[0].debt = 48;
      state.news = "Backlog empty. Developers are reducing technical debt.";
    } else {
      g.cash = 95000;
      state.queue = ["portal", "mfa"];
      state.news =
        "Customer portal needs more cash. Move Security baseline up to start it first.";
    }
  }
}
export const staff = () => g.teams[ictTeam].count;
export const payroll = () => (staff() * salary(g.p, ictTeam)) / 365;
export const rate = () =>
  (staff() * g.p.rdWeeks * efficiency(g, ictTeam)) / (365 / 4);
export const delay = (x) => (x.weeks <= 10 ? 1 : x.weeks <= 24 ? 2 : 3);
export const weeks = (days) =>
  !Number.isFinite(days) ? "—" : Math.round((days * 10) / 7) / 10 + " wk";
export const fees = (ids) => ids.reduce((n, id) => n + project(id).cost, 0);
export const scheduled = () => [state.active, ...state.queue].filter(Boolean);

// Include shared and cross-system prerequisites once, in dependency order.
export function chain(id) {
  const seen = new Set([...Object.keys(g.rd.done), ...scheduled()]);
  const ids = [];
  function visit(key) {
    if (seen.has(key)) return;
    seen.add(key);
    project(key).requires.forEach(visit);
    ids.push(key);
  }
  visit(id);
  return ids;
}
export function valid(ids) {
  const ready = new Set([...Object.keys(g.rd.done), state.active]);
  for (const id of ids) {
    if (ready.has(id) || !project(id).requires.every((key) => ready.has(key)))
      return false;
    ready.add(id);
  }
  return true;
}
export function edit(i, delta) {
  const ids = [...state.queue];
  const [id] = ids.splice(i, 1);
  if (delta) ids.splice(i + delta, 0, id);
  return ids;
}

export function forecast(add = [], queue = state.queue) {
  let days = 0,
    effort = bonus(g, "effort");
  return [state.active, ...queue, ...add].filter(Boolean).map((id) => {
    const x = project(id);
    const started = id === state.active;
    const remaining = x.weeks * (1 - effort) - (started ? state.work : 0);
    const duration = !staff()
      ? Infinity
      : started && state.extra
        ? state.extra
        : Math.ceil(remaining / rate());
    days += duration;
    effort += x.effects.effort ?? 0;
    return { id, duration, days };
  });
}
export function advance(n) {
  const s = state;
  for (let i = 0; i < n; i++) {
    g.day++;
    g.cash -= payroll() + upkeep(g) / 365;
    if (!staff()) continue;
    if (!s.active) {
      const x = project(s.queue[0]);
      if (!x || x.cost > g.cash) {
        const worst = g.rd.systems.reduce((a, b) => (a.debt > b.debt ? a : b));
        worst.debt = Math.max(0, worst.debt - PAYDOWN * rate());
        continue;
      }
      s.active = s.queue.shift();
      if (s.replace === s.active) s.replace = null;
      g.cash -= x.cost;
      s.news = x.name + " started · " + money(x.cost) + " paid.";
    }
    const x = project(s.active);
    if (s.extra) s.extra--;
    else s.work += rate();
    if (s.extra || s.work < weeksOf(g, x)) continue;
    if (!isSprint(x.id)) g.rd.done[x.id] = g.day;
    const sys = g.rd.systems[x.system];
    sys.quality = Math.min(100, sys.quality + x.quality);
    sys.debt = Math.max(0, sys.debt - (x.debt ?? 10));
    s.news =
      x.name +
      " delivered." +
      (s.queue.length ? "" : " Developers return to maintenance.");
    s.active = null;
    s.work = 0;
  }
}
