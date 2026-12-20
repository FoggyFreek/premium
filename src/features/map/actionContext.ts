import { initiatives, type Initiative } from "../../engine/initiatives";
import { exposures } from "../../engine/localRisk";
import { ageBand, world, type Game } from "../../engine/model";
import { defaultPlan, quotePlan } from "../../engine/prevention";
import {
  familyInfo,
  lineWeights,
  type Family,
  type Site,
} from "../../engine/republic";
import { perils } from "../../engine/risk";
import { dataDown } from "../../engine/systems";
import { translator } from "../../lib/i18n";
import { demographicContext } from "./DemographicControls";
import { extras, statLabel, type Extra, type Look } from "./statistics";

const tr = translator("map");
const pv = translator("prevention");
const overlayRisks: Partial<Record<Extra, Family[]>> = {
  plains: ["flood"],
  tracks: ["storm"],
  hazards: ["flood", "fire", "theft"],
  fraudsters: ["fraud"],
};

// The most recently selected layer leads. Default-on hazard markers alone
// shouldn't turn every statistic into a catastrophe campaign.
export function actionContext(
  g: Game,
  site: Site,
  look: Look,
  overlay?: Extra,
) {
  const active = overlay && look.extra[overlay] ? overlay : undefined;
  const filter = active ? undefined : look.demographic?.filter;
  const risks: Family[] = active
    ? (overlayRisks[active] ?? [])
    : filter || look.stat === "population"
      ? []
      : [look.stat];
  const whole = typeof look.selected !== "number";
  const book = world.lines.map(() => 0);
  for (const id of g.book) {
    const a = g.agents[id];
    if (whole ? a.area !== site.area : a.site !== site.id) continue;
    if (filter?.metric === "age" && ageBand(a.age) !== filter.age) continue;
    if (filter?.metric === "size" && a.household !== filter.size) continue;
    book[a.line] += a.count;
  }
  const relevant = (line: number) => risks.some((r) => lineWeights[line][r]);
  const score = (l: number) =>
    Number(filter?.metric === "uninsured" && filter.line === l) * 16 +
    Number(relevant(l)) * 8 +
    Number(book[l] > 0) * 4 +
    Number(!!g.products[l]) * 2 +
    Math.max(0, ...risks.map((r) => lineWeights[l][r] ?? 0));
  const lines = world.lines
    .map((_, i) => i)
    .sort((a, b) => score(b) - score(a) || book[b] - book[a]);
  const label = active
    ? tr(extras.find((x) => x.id === active)!.label)
    : look.demographic
      ? demographicContext(look.demographic, look.selected)
      : tr(statLabel(look.stat));
  const research =
    risks.includes("fraud") ||
    active === "book" ||
    (filter && ["age", "size", "income"].includes(filter.metric));
  const first: "research" | "pricing" | "campaign" = research
    ? "research"
    : (active === "rivals" || filter?.metric === "uninsured") &&
        g.products.some(Boolean)
      ? "pricing"
      : "campaign";
  return { lines, label, risks, filter, first, book, area: site.area };
}
export type ActionContext = ReturnType<typeof actionContext>;

export function catalogueMatches(x: Initiative, query: string) {
  const search = query.trim().toLowerCase();
  return (
    !search ||
    [
      pv(x.name),
      pv(x.info),
      x.statistic && tr(familyInfo[x.statistic].label),
      ...Object.entries(x.targets).flatMap(([line, ks]) => [
        pv(world.lines[+line]),
        ...ks.map((k) => pv(perils[+line][k])),
      ]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search)
  );
}

// Resolve a multi-product initiative to the chosen product when compatible.
export function mapPlan(
  g: Game,
  x: Initiative,
  area: number,
  line: number,
  weeks: number,
  budget: number,
) {
  const plan = { ...defaultPlan(g, x.id), area, weeks, budget };
  if (x.targets[line]) plan.line = line;
  const q = quotePlan(
    g,
    x.unit ? { ...plan, cap: Number.MAX_SAFE_INTEGER } : plan,
  );
  plan.cap = Math.ceil(1.2 * q.demand) * q.unit;
  return { plan, quote: q };
}

export function relatedCampaigns(ctx: ActionContext, line: number) {
  return initiatives.filter((x) => {
    if (!x.targets[line]) return false;
    if (!ctx.risks.length) return true;
    if (x.statistic) return ctx.risks.includes(x.statistic);
    return x.targets[line].some((k) =>
      ctx.risks.some((r) => exposures[line][perils[line][k]][r]),
    );
  });
}

// Compare a small, relevant shortlist. Quoting the entire catalogue projects
// a year of claims for each entry, even for completely unrelated products.
export function analystPick(
  g: Game,
  ctx: ActionContext,
  line: number,
  weeks: number,
  budget: number,
) {
  if (!g.teams[3].count || dataDown(g)) return;
  const candidates = relatedCampaigns(ctx, line)
    .filter((x) => x.freq || x.sev)
    .sort(
      (a, b) =>
        Number(!!b.statistic) - Number(!!a.statistic) ||
        Number(a.type !== 0) - Number(b.type !== 0),
    );
  let best: { key: string; net: number } | undefined;
  for (const x of candidates.slice(0, Math.min(8, 3 + g.teams[3].count))) {
    const { quote: q } = mapPlan(g, x, ctx.area, line, weeks, budget);
    const net = q.saved - q.total;
    if (!q.error && q.policies && net > (best?.net ?? 0))
      best = { key: x.id, net };
  }
  return best;
}
