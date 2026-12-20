import { translator } from "./i18n";

const tr = translator("prevention");

// Keep forecasts broad. Actual spending and retrospective estimates stay in euros.
export function campaignBenefit(net: number) {
  if (net < 0) return { label: tr("Negative"), color: "bad" };
  if (net < 2_500) return { label: tr("Minimal"), color: "" };
  if (net < 15_000) return { label: tr("Significant"), color: "good" };
  return { label: tr("Large"), color: "good" };
}
