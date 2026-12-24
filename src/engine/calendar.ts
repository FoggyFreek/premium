import { closeMonth, monthOf } from "./analytics";
import { countryStatistics, recordAwareness } from "./awareness";
import { stream, world } from "./core";
import { economicYear } from "./economy";
import { closeImpact } from "./impact";
import { recordOpeningPrices } from "./investments";
import { marketMovers } from "./marketOutlook";
import type { Game } from "./model";
import { cost, news } from "./posting";
import { advancePrevention } from "./prevention";
import { bind, needsRenewal, renewalReminderDay } from "./reinsurance";
import {
  HISTORY,
  families,
  familyIndex,
  familyInfo,
  provinceRate,
  published,
  republic,
  yearLabel,
} from "./republic";
import { develop, quarterOf } from "./systems";
import { expire, salesOutlook } from "./underwriting";

// Review the current month on its last day. Analytics closes it before
// the following day's accrual, including at the turn of the year.
export function isMonthEnd(day: number) {
  return monthOf(day) !== monthOf(day + 1);
}

function beginYear(g: Game) {
  const rep = republic(g.seed);
  const t = HISTORY + g.period;
  for (const era of rep.eras) {
    if (era.publicAt === t) news(g, era.name + " · " + era.description);
    if (era.publicAt < t && era.end === t)
      news(g, era.name + " ends · Its effects may linger");
  }
  const event = rep.regionalEvents.find((e) => e.t === t);
  if (event)
    news(
      g,
      world.cities[event.area].label +
        " · " +
        event.title +
        " · " +
        event.detail,
    );
  const movers = g.period ? marketMovers(g) : null;
  if (movers) {
    const signed = (n: number) => (n > 0 ? "+" : "") + n + "%";
    news(
      g,
      "Market rates in one year · " +
        movers.top.name +
        " " +
        signed(movers.top.change) +
        ", " +
        movers.bottom.name +
        " " +
        signed(movers.bottom.change) +
        " · Compare your prices",
    );
  }
  if (g.period > 0) {
    const { climate, inflation, pressure, bank } = economicYear(
      g.seed,
      g.period,
    );
    const decision =
      bank.change > 0
        ? "Central bank raises the policy rate to "
        : bank.change < 0
          ? "Central bank cuts the policy rate to "
          : "Central bank holds the policy rate at ";
    news(g, decision + bank.rate.toFixed(2) + "% · See Investments");
    news(
      g,
      "Economy · " +
        climate +
        " · Annual inflation " +
        inflation.toFixed(2) +
        "% · Review pricing",
    );
    if (pressure.lines.length) {
      const [a, b] = pressure.lines;
      news(
        g,
        "Temporary claims costs · " +
          world.lines[a] +
          " and " +
          world.lines[b] +
          " · +" +
          pressure.points +
          " pp above general inflation since launch",
      );
    }
  }
  bind(g);
  if (g.reinsurance.years[g.period])
    news(g, "Annual reinsurance active · See Reinsurance for limits");
}

export function beginDay(g: Game, dayOfYear: number) {
  const { day } = g;
  stream(g, 1);
  const month = monthOf(day);
  if (month !== g.month.m) closeMonth(g, month);

  if (dayOfYear === 0) beginYear(g);
  if (day === 30)
    news(
      g,
      "Data room · An analyst can review your largest active product for proof of purchase",
    );
  if (dayOfYear + 1 === renewalReminderDay && needsRenewal(g))
    news(g, "January renewals · Choose optional cover in Reinsurance");
  const treaty = g.reinsurance.years[g.period];
  if (treaty?.xl) cost(g, treaty.xlPremium / 365, "xlPremium");
  if (treaty?.stop) cost(g, treaty.stopPremium / 365, "stopPremium");
  const quarter = quarterOf(day);
  if (quarter !== g.impact.current.quarter)
    closeImpact(g, quarter, salesOutlook(g));
  advancePrevention(g);
  recordAwareness(g);
  develop(g);
  expire(g);
  recordOpeningPrices(g);
}

// The annual bulletin highlights the largest change against the five-year average.
export function publishStatistics(g: Game) {
  const rep = countryStatistics(g);
  const t = published(g.period) - 1;
  if (t < 5) return;
  let best = { score: 0, text: "" };
  for (const f of families.filter(
    (f) => f !== "fraud" && f !== "flood" && f !== "storm",
  ))
    for (let area = 0; area < 4; area++) {
      const i = familyIndex[f],
        now = provinceRate(rep, i, area, t);
      let before = 0;
      for (let k = 1; k <= 5; k++)
        before += provinceRate(rep, i, area, t - k) / 5;
      const change = before ? now / before - 1 : 0;
      if (Math.abs(change) > best.score)
        best = {
          score: Math.abs(change),
          text:
            familyInfo[f].label +
            " in " +
            world.cities[area].name +
            " " +
            (change > 0 ? "up " : "down ") +
            Math.round(Math.abs(change) * 100) +
            "% on the five-year average",
        };
    }
  if (best.text)
    news(
      g,
      "Statistics office · " +
        yearLabel(t) +
        " figures: " +
        best.text.charAt(0).toLowerCase() +
        best.text.slice(1),
    );
}
