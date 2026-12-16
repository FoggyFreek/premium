import { totals } from "../src/engine/campaign.ts";
import { events, ratio } from "../src/engine/model.ts";

// Keep references to quarterly hazard records even as the UI drops old quarters.
export function eventLog(g) {
  const rows = new Map(),
    hazards = new Map();
  const profit = [],
    solvency = [];
  const prices = [],
    news = [];
  let units;
  function beforeTick() {
    units = g.stocks.map((s) => s.units);
  }
  function sample() {
    profit[g.day] = totals(g).profit;
    solvency[g.day] = ratio(g);
    prices[g.day] = g.stocks.map((s) => s.price);
  }
  sample();
  function closeDay() {
    sample();
    for (const h of g.marketNews.headlines)
      if (h.day === g.day && h.gain < 0) {
        news.push({
          day: g.day,
          title: h.title,
          loss: -h.gain,
          units,
          emergency: g.cards.some(
            (c) => c.day === g.day && c.title === h.title,
          ),
        });
      }
    for (const c of g.cards) {
      if (c.day !== g.day || !events.cards[c.type].emergency) continue;
      const e =
        c.hazard === undefined
          ? null
          : g.active.find((x) => x.hazard === c.hazard);
      const name = e ? g.impact.current.hazards[c.hazard].name : c.title;
      const market =
        g.marketNews.headlines.find((x) => x.day === g.day && x.title === name)
          ?.gain ?? 0;
      const row = {
        title: c.title,
        kind: e?.kind ?? events.shocks.find((x) => x[1] === name)?.[0],
        start: c.day,
        last: e ? e.end - 1 : c.day,
        market,
        parts: new Set(),
        response: "none",
      };
      rows.set(c.id, row);
      if (e) hazards.set(c.hazard, row);
    }
    for (const [id, part] of Object.entries(g.impact.current.hazards)) {
      const row = hazards.get(Number(id));
      row.parts.add(part);
      if (part.settled > (row.previous?.get(part) ?? 0))
        row.lastSettlement = g.day;
      row.previous ??= new Map();
      row.previous.set(part, part.settled);
    }
    // Settlements on earlier quarters still update their original record.
    for (const q of g.impact.history) {
      for (const [id, part] of Object.entries(q.hazards)) {
        const row = hazards.get(Number(id));
        if (part.settled > row.previous.get(part)) row.lastSettlement = g.day;
        row.previous.set(part, part.settled);
      }
    }
  }
  function respond(c, action) {
    const r = rows.get(c.id);
    if (r) {
      r.response = action;
      r.delay = g.day - c.day;
    }
  }
  function finish() {
    return [...rows.values()].map(({ parts, previous, ...r }) => {
      for (const k of ["claims", "gross", "paid", "settled", "days", "rep"])
        r[k] = [...parts].reduce((s, x) => s + x[k], 0);
      const end = Math.min(g.day, r.last);
      const before = profit[r.start - 1];
      r.dip = Math.max(0, before - Math.min(...profit.slice(r.start, end + 1)));
      r.lowSolvency = Math.min(...solvency.slice(r.start, end + 1));
      r.recovery = null;
      if (r.dip > 0) {
        for (let d = r.last; d + 6 <= g.day; d++)
          if (profit.slice(d, d + 7).every((x) => x >= before)) {
            r.recovery = d - r.last;
            break;
          }
      }
      r.followUp = g.day - r.last;
      r.major = r.gross + Math.max(0, -r.market) >= 100000;
      return r;
    });
  }
  function market() {
    return news.map(({ units, ...h }) => {
      // Mark the holdings exposed at impact to subsequent closes, ignoring later orders.
      const value = (d) => prices[d].reduce((s, p, i) => s + p * units[i], 0);
      const base = value(h.day - 1);
      const change = (d) => value(h.day + d) / base - 1;
      const follow = g.day - h.day;
      let streak = 0,
        recovery = null;
      for (let d = 0; d <= follow; d++) {
        streak = change(d) >= 0 ? streak + 1 : 0;
        if (streak === 7) {
          recovery = d - 6;
          break;
        }
      }
      return {
        ...h,
        base,
        follow,
        recovery,
        returns: [0, 30, 90, 180, 365].map((d) =>
          d <= follow ? change(d) : null,
        ),
      };
    });
  }
  return { beforeTick, closeDay, respond, finish, market };
}
