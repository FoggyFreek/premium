import { challenges, result, startCompany } from "../src/engine/campaign.ts";
import { world, required, ratio } from "../src/engine/model.ts";
import { act } from "../src/engine/actions.ts";
import { tick } from "../src/engine/tick.ts";
import {
  resolve,
  commissionOf,
  partnerResults,
} from "../src/engine/partners.ts";
import { defaultPlan, quotePlan } from "../src/engine/prevention.ts";
import { initiatives } from "../src/engine/initiatives.ts";
import { mkdirSync, writeFileSync } from "node:fs";

// Rank live planner quotes by expected net savings. Never read hidden offer losses.
function steer(g, mode) {
  let best;
  for (const [id, o] of g.offers.entries()) {
    if (o.state !== "signed" || world.partners[id].migration) continue;
    for (const x of initiatives) {
      if (!x.type || !x.targets[o.line] || (!x.freq && !x.sev)) continue;
      const plan = {
        ...defaultPlan(g, x.id),
        source: id + 1,
        line: o.line,
        weeks: 16,
        budget: mode === "max" ? 3 : mode === "strong" ? 2 : 0,
        cap: ["strong", "max"].includes(mode) ? 50000 : 10000,
      };
      const q = quotePlan(g, plan);
      if (q.error || !q.count || q.total > g.cash - required(g) || q.saved <= 0)
        continue;
      if (mode !== "push" && q.saved < 1.3 * q.total) continue;
      const net = q.saved - q.total;
      if (!best || net > best.net) best = { plan, net };
    }
  }
  if (best) act(g, { kind: "prevent", plan: best.plan });
}
function run({ years, seed, target }, strategy, mode, sandbox) {
  const g = startCompany(
    { mode: sandbox ? "sandbox" : "ranked", years, name: "Partners" },
    seed,
    "trial",
  );
  act(g, { kind: "office", city: 2 });
  const focus = strategy === "coast" || strategy === "lean";
  // Keep Velora and vary when Coast Guild stops writing new business.
  const end = years * 365;
  const exitDay = { early: end - 365, mid: end - 182, rotate: end - 112, late: end }[strategy];
  const duo = strategy === "duo" || !!exitDay;
  const managed = duo || ["managed", "hold", "carrier"].includes(strategy);
  const all = strategy === "all",
    screened = strategy === "screen" || managed;
  const decisions = [];
  let low = Infinity;
  const books = [];
  while (!g.ending) {
    for (const c of [...g.cards])
      act(g, { kind: "respond", id: c.id, choice: 0 });
    if (g.day % 14 === 0) {
      const staff = focus
        ? [
            0,
            0,
            0,
            Number(g.day >= 112 && g.offers[2].state === "pending"),
            Number(strategy === "coast"),
          ]
        : [
            0,
            managed
              ? Math.ceil(
                  (Math.max(0, g.exposure - g.delegated[1] - 0.001) * 1.8) /
                    (365 * g.p.capacity) +
                    g.queue.length / 100,
                )
              : Number(
                  g.exposure > g.delegated[1] + 0.001 || g.queue.length > 0,
                ),
            0,
            Number(
              managed ||
                (screened &&
                  g.offers.some(
                    (o, i) =>
                      o.state === "pending" && !world.partners[i].migration,
                  )),
            ),
            1,
          ];
      staff.forEach((n, team) => {
        const delta = n - g.teams[team].count;
        if (delta) act(g, { kind: "staff", team, delta });
      });
    }
    if (g.day === exitDay && g.offers[2].state === "signed") {
      act(g, { kind: "terminate", id: 2 });
      decisions.push({ day: g.day, id: 2, exit: true });
    }
    g.offers.forEach((o, id) => {
      if (o.deal.renewal) act(g, { kind: "renewPartner", id });
      if (o.state !== "pending" || o.arrives > g.day) return;
      const info = world.partners[id],
        services = resolve(info, { accept: true, claims: true });
      if (
        (focus && id !== 2) ||
        (duo && ![2, 5].includes(id)) ||
        (exitDay && id === 2 && g.day >= exitDay) ||
        (!all && info.migration) ||
        (strategy === "carrier" &&
          (!services.claims || (info.line === 2 && g.day < 730)))
      ) {
        act(g, { kind: "decline", id });
        return;
      }
      if ((screened || focus) && !o.estimate) {
        if (!o.analysis) act(g, { kind: "analyse", id });
        return;
      }
      // Charge one third of the acquisition price against each of three years of premium.
      // Allow extra margin for the early e-bike theft wave and travel shocks.
      const buffer = managed
        ? info.line === 2
          ? 0.29
          : info.line === 3
            ? 0.16
            : 0.08
        : 0;
      const accept =
        (!screened && !focus) ||
        o.estimate +
          commissionOf(info, services) +
          o.price / o.premium / 3 +
          buffer <
          0.95;
      act(g, { kind: accept ? "accept" : "decline", id, services });
      if (o.state !== "pending")
        decisions.push({
          day: g.day,
          id,
          round: o.round,
          state: o.state,
          estimate: o.estimate,
        });
    });
    if (managed && strategy !== "hold")
      g.offers.forEach((o, id) => {
        if (o.state !== "signed" || world.partners[id].migration || o.analysis)
          return;
        const last = o.reviews.at(-1);
        if (last && !last.decision) {
          const exit =
            !duo &&
            last.combined > 115 &&
            last.plan === "repair" &&
            o.reviews.at(-2)?.combined > 100;
          const plan =
            last.combined > 95
              ? "repair"
              : last.combined < 75
                ? "expand"
                : "standard";
          if (exit) act(g, { kind: "terminate", id });
          else act(g, { kind: "adjustPartner", id, plan });
          decisions.push({ id, ...last, exit });
        } else if (g.day >= (last ? last.day + 300 : o.signed + 150))
          act(g, { kind: "reviewPartner", id });
      });
    if (
      mode !== "off" &&
      g.policies &&
      g.day % (["double", "strong", "max"].includes(mode) ? 56 : 112) === 0
    )
      steer(g, mode);
    tick(g);
    low = Math.min(low, ratio(g));
    if (
      g.products.some(Boolean) ||
      g.book.some((id) => g.contracts[id]?.partner === undefined)
    )
      throw Error("Direct business");
    if (g.day % 365 === 0)
      books.push(
        partnerResults(g, g.day / 365).map(
          ({ earned, claimed, costs, result }) => ({
            earned,
            claimed,
            costs,
            result,
          }),
        ),
      );
  }
  const r = result(g);
  if (!Number.isFinite(r.profit) || r.invested || r.investments)
    throw Error("Unexpected ledger");
  const offers = g.offers.map(
    ({ state, estimate, signed, commission, paid }, i) => ({
      name: world.partners[i].name,
      state,
      estimate,
      signed,
      commission,
      paid,
    }),
  );
  const campaigns = g.prevention
    .filter((c) => c.launched)
    .map(({ start, key, source, spent, saved }) => ({
      start,
      key,
      source,
      spent,
      saved,
    }));
  return {
    strategy,
    decisions,
    expenses: g.lineHistory.map((y) => y.items),
    mode,
    target,
    r,
    annual: g.reports.map(({ premium, claims, costs }) => ({
      premium,
      claims,
      costs,
    })),
    low,
    offers,
    books,
    campaigns,
  };
}
const [strategies = "managed", modes = "off,strong", scenario] =
  process.argv.slice(2);
const ceo = scenario === "ceo";
const folder = ceo ? "reports/partnerCEO/" : "reports/partnerManagement/";
mkdirSync(folder, { recursive: true });
const seeds = ceo ? undefined : scenario;
for (const s of strategies.split(","))
  if (
    ![
      "lean",
      "coast",
      "all",
      "renew",
      "screen",
      "managed",
      "hold",
      "carrier",
      "duo",
      "rotate",
      "early",
      "mid",
      "late",
    ].includes(s)
  )
    throw Error("Unknown strategy " + s);
for (const m of modes.split(","))
  if (!["off", "select", "push", "double", "strong", "max"].includes(m))
    throw Error("Unknown campaign mode " + m);
for (const c of seeds
  ? seeds
      .split(",")
      .map(Number)
      .map((seed) => ({ ...challenges[0], seed }))
  : challenges.filter((c) => !ceo || c.years === 7))
  for (const strategy of strategies.split(","))
    for (const mode of modes.split(",")) {
      const data = run(c, strategy, mode, !!seeds);
      const { r, offers, campaigns } = data;
      const key = [r.years, r.seed, strategy, mode].join("-");
      const prefix =
        seeds &&
        challenges.some((c) => c.seed === r.seed && c.years === r.years)
          ? "sandbox-"
          : "";
      writeFileSync(
        folder + prefix + key + ".json",
        JSON.stringify(data, null, 2),
      );
      console.log(
        key,
        r.day,
        r.profit,
        r.policies,
        r.reason,
        campaigns.length,
        offers.map((o) => o.state[0] + Math.round(o.estimate * 100)).join(" "),
      );
    }
