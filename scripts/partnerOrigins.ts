// First published offers, with live rival repricing and no player sales.
import { act } from "../src/engine/actions";
import { create, market, world } from "../src/engine/model";
import { tick } from "../src/engine/tick";

type Sample = {
  ratio: number;
  policies: number;
  loss: number;
  premium: number;
};
const samples = world.partners.map((): Sample[] => []);
for (let seed = 1; seed <= 50; seed++) {
  const g = create(seed);
  act(g, { kind: "office", city: 0 });
  const last = Math.max(...g.offers.map((o) => o.arrives));
  while (g.day < last) {
    tick(g);
    if (g.ending) throw Error(`Seed ${seed} ended on day ${g.day}`);
    g.offers.forEach((o, i) => {
      if (g.day !== o.arrives) return;
      samples[i].push({
        ratio: o.base / market(g, o.line),
        policies: o.policies,
        loss: o.loss,
        premium: o.premium,
      });
    });
  }
}
console.table(
  samples.map((rows, i) => {
    const median = (key: keyof Sample) => {
      const values = rows.map((r) => r[key]).sort((a, b) => a - b);
      const mid = Math.floor(values.length / 2);
      return (values[mid - 1] + values[mid]) / 2;
    };
    return {
      partner: world.partners[i].name,
      marketPct: (median("ratio") * 100).toFixed(1),
      atLeast150: rows.filter((r) => r.ratio >= 1.5).length,
      policies: median("policies"),
      empty: rows.filter((r) => !r.policies).length,
      premium: Math.round(median("premium")),
      lossPct: (median("loss") * 100).toFixed(1),
    };
  }),
);
