// One anniversary per household. Hold the economy, rivals and service fixed
// to isolate the price effect from claims, hiring and rival repricing.
import { act } from "../src/engine/actions";
import { create, defaults, market, world } from "../src/engine/model";
import { partnerBook, publishOffer } from "../src/engine/partners";
import { renewPolicies } from "../src/engine/renewals";

const id = world.partners.findIndex((p) => p.name === "StudyGo");
const ratios = [0.9, 1, 1.1, 1.25, 1.4, 1.5, 1.825];
const totals = ratios.map(() => ({ opening: 0, renewed: 0, added: 0 }));
for (let seed = 1; seed <= 50; seed++) {
  const company = create(seed, { ...defaults, cycle: 0 });
  act(company, { kind: "office", city: 0 });
  const offer = company.offers[id];
  company.day = offer.arrives = 1;
  publishOffer(company, id);
  if (!act(company, { kind: "accept", id })) throw Error("Purchase failed");
  for (const [j, ratio] of ratios.entries()) {
    const g = structuredClone(company);
    g.offers[id].base = ratio * market(g, offer.line);
    for (let d = 0; d < 365; d++) renewPolicies(g, d);
    const renewed = g.lines[offer.line].renewals;
    totals[j].opening += offer.policies;
    totals[j].renewed += renewed;
    totals[j].added += partnerBook(g, id).policies - renewed;
  }
}
console.table(
  totals.map(({ opening, renewed, added }, i) => ({
    market: ratios[i],
    opening,
    renewed,
    added,
    retainedPct: ((100 * renewed) / opening).toFixed(1),
    newPct: ((100 * added) / opening).toFixed(1),
  })),
);
