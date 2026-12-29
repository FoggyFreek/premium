import { act, resolveReview } from "./actions";
import { accruePortfolio, closeAccounts, postOperatingCosts } from "./accounts";
import { beginDay, isMonthEnd } from "./calendar";
import { generateClaims, processClaimQueue } from "./claims";
import { stream } from "./core";
import { advanceEvents, advanceHazards, announceTrends } from "./events";
import { advanceInvestments } from "./investments";
import type { Game } from "./model";
import { openCompletedOffices } from "./offices";
import { advanceOffers } from "./partnerAnalysis";
import { lapseOffers, partnerSettlements } from "./partners";
import { processOverflow } from "./policies";
import { reviewProductLicence } from "./productLicences";
import { collectPremiums, fadeReputation, recordInside } from "./posting";
import { closePrevention } from "./prevention";
import { auditCompany, reviewConduct } from "./regulation";
import { renewPolicies, repriceRivals } from "./renewals";
import { openInterview } from "./state";
import { advanceStudies, flagLossTrends } from "./studies";
import { advanceWorkforce, advanceConsultants } from "./workforce";

export { report } from "./accounts";
export { damageFactor } from "./claims";
export { resignationReason } from "./workforce";

// The stage order and stream IDs are part of seeded replays.
export function tick(g: Game) {
  if (g.office < 0 || g.ending) return;

  // The browser stops for interviews. Unattended play grants by default.
  const c = openInterview(g);
  if (c && !c.refusal)
    act(g, { kind: "decideClaim", id: c.claim.id, verdict: "grant" });
  if (g.rules.inside) recordInside(g);

  const dayOfYear = (++g.day - 1) % 365;
  beginDay(g, dayOfYear);
  resolveReview(g);
  advanceEvents(g, dayOfYear);
  advanceHazards(g);

  repriceRivals(g);
  processOverflow(g, g.day);
  renewPolicies(g, dayOfYear);
  accruePortfolio(g);
  advanceStudies(g);
  collectPremiums(g);
  advanceOffers(g);

  generateClaims(g);
  // Household draws use entities 1 and up. Partners keep entity zero.
  stream(g, 8);
  partnerSettlements(g);
  lapseOffers(g);

  stream(g, 9);
  const payroll = advanceWorkforce(g);
  // Training and recovery can free checks after today's premiums accrued.
  processOverflow(g, g.day + 1);
  processClaimQueue(g);
  postOperatingCosts(g, payroll);
  advanceConsultants(g);

  advanceInvestments(g);
  announceTrends(g);

  // Reset daily, even when there is no monthly review. The closing RNG
  // state is part of the save and replay.
  stream(g, 11);
  if (isMonthEnd(g.day)) {
    fadeReputation(g);
    flagLossTrends(g);
    reviewConduct(g);
  } else auditCompany(g, "daily");
  closePrevention(g);
  closeAccounts(g, dayOfYear);
  if (!g.ending) {
    openCompletedOffices(g);
    reviewProductLicence(g);
  }
}
