// node --import tsx scripts/staffingReference.ts [--wide]
// Managed partner-heavy run, separate from the standard balanced bot.
import { startCompany, result, rankedSeed } from "../src/engine/campaign";
import { act } from "../src/engine/actions";
import { tick } from "../src/engine/tick";
import { standard, world, capital, type Action } from "../src/engine/model";
import { resolve, commissionOf } from "../src/engine/partners";
import { fraudDown } from "../src/engine/systems";
import { research } from "./research";
const ranked = rankedSeed(5);
const wide = process.argv.includes("--wide");
const seeds = wide
  ? [
      ranked,
      ...Array.from(
        { length: 8 },
        (_, i) => (42 + Math.imul(i, 0x9e3779b1)) >>> 0,
      ),
    ]
  : [ranked];
const lean = [0, 3, 0, 1, 0, 0, 0, 0, 1],
  staffed = [1, 3, 1, 1, 1, 1, 0, 0, 1];
function run(
  seed: number,
  name: string,
  team: number[],
  manual: number,
  investigate = false,
) {
  const training = 15000,
    lines = [0, 6],
    cover = 0.9,
    city = 2;
  const g = startCompany({ mode: "ranked", years: 5, name }, seed, "local");
  const send = (a: Action) => act(g, a);
  send({ kind: "office", city });
  send({ kind: "rule", key: "training", value: training });

  for (const line of lines) {
    let x = standard(g.p, line);
    x.base = Math.round(x.base * 1.05);
    x.cover = cover;
    x.regions = line === 0 ? [1.05, 1.05, 1, 1] : [1.05, 1, 1.05, 1];
    send({ kind: "product", line, value: x });
  }
  let decisions = 0,
    checks = 0,
    reviewCount = 0;
  while (!g.ending && g.day < 1825) {
    for (const card of [...g.cards])
      send({ kind: "respond", id: card.id, choice: 0 });
    if (g.day % 14 === 0) {
      for (const i of [6, 0, 1, 2, 3, 4, 5, 7, 8]) {
        const delta = team[i] - g.teams[i].count;
        if (delta) send({ kind: "staff", team: i, delta });
      }
      if (g.teams[3].count) research(g);
    }
    if (!g.day && team[8])
      send({ kind: "backlog", projects: ["rules", "mart"] });
    g.offers.forEach((o, id) => {
      if (o.deal.renewal) send({ kind: "renewPartner", id });
      if (o.state === "signed" && !o.analysis) {
        const last = o.reviews.at(-1);
        if (last && !last.decision)
          send({
            kind: "adjustPartner",
            id,
            plan:
              last.combined > 95
                ? "repair"
                : last.combined < 75
                  ? "expand"
                  : "standard",
          });
        else if (g.day >= (last ? last.day + 300 : o.signed + 150)) {
          send({ kind: "reviewPartner", id });
          if (o.analysis) reviewCount++;
        }
      }
      if (o.state !== "pending" || o.arrives > g.day) return;
      const info = world.partners[id],
        services = resolve(info, { accept: true, claims: true });
      if (info.migration) return;
      if (!o.estimate) {
        if (!o.analysis) {
          send({ kind: "analyse", id });
        }
        return;
      }
      const buy =
        o.estimate + commissionOf(info, services) + o.price / o.premium / 3 <
        0.9;
      if (buy) send({ kind: "accept", id, services });
      else send({ kind: "decline", id });
    });
    if (manual && g.day % manual === 0)
      for (const q of [...g.desk.pending]) {
        send({
          kind: "decide",
          id: q.id,
          accept: true,
          condition: name !== "Blind",
        });
        if (q.decision !== "Pending") decisions++;
      }
    if (investigate && !fraudDown(g))
      for (const q of [...g.queue]) {
        if (q.score >= 70 && q.amount >= 1000) {
          send({ kind: "claim", id: q.id, choice: "Investigate" });
          if (q.paid !== undefined) checks++;
        }
      }
    if (g.day % 90 === 0) {
      const picks = [2, 3, 4];
      const c = capital(g);
      const orders = g.stocks.map((s, sector) => ({
        kind: "trade" as const,
        sector,
        amount:
          c *
            (sector === 0
              ? 0.4
              : picks.includes(sector)
                ? 0.35 / picks.length
                : 0) -
          s.units * s.price,
      }));
      for (const order of orders.filter((x) => x.amount < 0)) send(order);
      for (const order of orders.filter((x) => x.amount > 0)) send(order);
    }
    tick(g);
  }
  const r = result(g);
  console.log(
    JSON.stringify({
      version: r.version,
      seed,
      name,
      days: g.day,
      profit: r.profit,
      underwriting: r.underwriting,
      decisions,
      checks,
      reviewCount,
      expired: g.desk.expired,
      eligible: r.eligible,
    }),
  );
}
for (const seed of seeds) {
  run(seed, "Weekly", lean, 7, true);
  run(seed, "Blind", lean, 7, true);
  run(seed, "Staffed", staffed, 7);
  run(seed, "Ignore", lean, 0, true);
  if (wide) {
    run(seed, "Auto", staffed, 0);
    for (const i of [0, 2, 4, 5])
      run(
        seed,
        "Remove " + i,
        staffed.map((n, j) => (j === i ? 0 : n)),
        7,
      );
  }
}
