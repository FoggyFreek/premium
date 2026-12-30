import { clamp, random, streamSeed } from "./core";
import type { Game } from "./model";
import { complain, news, reput } from "./posting";

export const salesComplaintChance = 0.002;
export const rumourEthicsLoss = 0.2;
export const rumourReputationLoss = 0.12;

export const rumourHeadlines = {
  sales: "Full cover or just a sales pitch?",
  exclusion: "Is the small print shrinking payouts?",
  refusal: "Valid claims in the reject pile?",
};
export type RumourTopic = keyof typeof rumourHeadlines;

// A story can spread without a formal complaint or an audit finding.
export function wordOfMouth(g: Game, topic: RumourTopic) {
  g.audit.rumours = (g.audit.rumours ?? 0) + 1;
  g.ethics = clamp(g.ethics - rumourEthicsLoss, 0, 100);
  reput(g, -rumourReputationLoss);
  // The paper picks up a fresh tip at most once a quarter.
  if (!g.audit.column || g.day - g.audit.column.day >= 90) {
    g.audit.column = { day: g.day, topic };
    news(g, "Rumour mill — " + rumourHeadlines[topic]);
  }
}

// Each customer either complains, tells others informally or stays quiet.
// Keep these draws independent of quote acceptance, claim handling and audits.
function reaction(g: Game, topic: RumourTopic, draw: number, chance: number) {
  if (draw < chance) complain(g, "conduct");
  else if (draw < 3 * chance) wordOfMouth(g, topic);
}

export function misleadingSale(g: Game, household: number, count: number) {
  g.audit.evidence.misleading += count;
  const draw = { rng: streamSeed(g, 19, household) };
  for (let i = 0; i < count; i++)
    reaction(g, "sales", random(draw), salesComplaintChance);
}

export function hiddenExclusion(g: Game, claim: number) {
  reaction(
    g,
    "exclusion",
    random({ rng: streamSeed(g, 20, claim) }),
    g.p.exclusion,
  );
}
