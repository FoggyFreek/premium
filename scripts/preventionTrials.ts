// One intervention at a time, with the same starting portfolio and no other
// changes to price, coverage, staffing or investment policy within each pair.
import { mkdirSync, writeFileSync } from "node:fs";
import {
  create,
  defaults,
  world,
  standard,
  type Game,
} from "../src/engine/model";
import { tick } from "../src/engine/tick";
import { act } from "../src/engine/actions";
import { initiatives } from "../src/engine/initiatives";
import { defaultPlan, quotePlan } from "../src/engine/prevention";
import { totals } from "../src/engine/campaign";
import { partnerResults } from "../src/engine/partners";
import { partnerPolicies } from "../src/engine/analytics";

const partnerKeys = ["dog", "call", "storm", "driver", "charge", "double"];
const rows: Record<string, string | number>[] = [];
const out = "reports/prevention";
mkdirSync(out, { recursive: true });
function observe(g: Game, source: number) {
  const start = g.day;
  for (let i = 0; i < 365; i++) tick(g);
  if (g.day !== start + 365) throw Error(g.ending);
  const { profit, claims } = totals(g);
  const book = source ? partnerResults(g, g.period)[source - 1] : null;
  return {
    profit,
    claims,
    rep: g.rep,
    policies: g.policies,
    book: book?.claimed ?? 0,
  };
}
for (const seed of [36489, 91, 501, 305]) {
  for (const partner of [false, true]) {
    const g = create(seed, { ...defaults, cash: 100000000, products: 0 });
    act(g, { kind: "office", city: 1 });
    act(g, { kind: "staff", team: 1, delta: 20 });
    if (partner) for (const o of g.offers) o.arrives = 365;
    if (!partner)
      world.lines.forEach((_, line) =>
        act(g, { kind: "product", line, value: standard(g.p, line) }),
      );
    for (let i = 0; i < 365; i++) tick(g);
    // Align offer dates to measure each contract over the same policy year.
    const baseline = JSON.stringify(g);
    for (const [id, key] of (partner ? partnerKeys : [""]).entries()) {
      const source = partner ? id + 1 : 0;
      const game = JSON.parse(baseline) as Game;
      if (source) {
        act(game, { kind: "accept", id });
        if (!partnerPolicies(game, id)) throw Error("Empty contract");
      }
      const state = JSON.stringify(game);
      const control = observe(game, source);
      for (const x of initiatives.filter((x) => !source || x.id === key)) {
        const trial = JSON.parse(state) as Game;
        const plan = { ...defaultPlan(trial, x.id), source, cap: 1000000 };
        const q = quotePlan(trial, plan);
        if (q.error) throw Error(x.id + " " + q.error);
        act(trial, { kind: "prevent", plan });
        const result = observe(trial, source),
          r = trial.prevention[0];
        if (!r.launched || !r.finished || !Number.isFinite(r.saved))
          throw Error(x.id);
        rows.push({
          seed,
          key: x.id,
          name: x.name,
          book: source ? world.partners[id].name : "Direct",
          type: x.type,
          count: r.count,
          forecast: q.saved,
          spent: r.spent,
          saved: r.saved,
          net: r.saved - r.spent,
          profitDelta: result.profit - control.profit,
          reportedDelta: source
            ? control.book - result.book
            : control.claims - result.claims,
          repDelta: result.rep - control.rep,
          policyDelta: result.policies - control.policies,
        });
      }
      console.log(
        seed,
        source ? world.partners[id].name : "Direct",
        rows.length,
      );
    }
    writeFileSync(out + "/trials.json", JSON.stringify(rows, null, 2));
  }
}
