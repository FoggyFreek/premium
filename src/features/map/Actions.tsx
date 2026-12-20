import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  ChevronDown,
  CloudSun,
  Megaphone,
  Minus,
  Plus,
  Search,
  Tags,
  Zap,
} from "lucide-react";
import { ageLabels } from "../../engine/analytics";
import {
  budgets,
  durations,
  initiative,
  initiatives,
} from "../../engine/initiatives";
import {
  REGION_MAX,
  REGION_MIN,
  REGION_STEP,
  regionFactor,
  snapRegion,
  world,
  type Game,
} from "../../engine/model";
import type { Site } from "../../engine/republic";
import { dataDown, dimReady } from "../../engine/systems";
import { campaignBenefit } from "../../lib/campaignBenefit";
import { date, grouped, money } from "../../lib/format";
import { getLanguage, translator } from "../../lib/i18n";
import {
  dispatch,
  openPrevention,
  reviewClaims,
  reviewProduct,
} from "../../stores/game";
import {
  actionContext,
  analystPick,
  catalogueMatches,
  mapPlan,
  relatedCampaigns,
  type ActionContext,
} from "./actionContext";
import type { Extra, Look } from "./statistics";

const tr = translator("map");
const pv = translator("prevention");
const sections = [
  ["campaign", Megaphone, "Launch campaign"],
  ["pricing", Tags, "Adjust province price"],
  ["research", ChartNoAxesCombined, "Compare in Data room"],
] as const;
type Selection = { g: Game; ctx: ActionContext; line: number };

export function Actions({
  g,
  site,
  look,
  overlay,
  collapsed,
  toggle,
  forecast,
}: {
  g: Game;
  site: Site;
  look: Look;
  overlay?: Extra;
  collapsed: boolean;
  toggle: () => void;
  forecast?: () => void;
}) {
  const language = getLanguage();
  const ctx = useMemo(
    () => actionContext(g, site, look, overlay),
    [g, site, look, overlay, g.day, g.book.length, language],
  );
  const [line, setLine] = useState(ctx.lines[0]);
  const [section, expand] = useState<ActionContext["first"] | undefined>(
    ctx.first,
  );
  const province = tr(world.cities[site.area].label);
  const age =
    ctx.filter?.metric === "age" && dimReady(g, "age")
      ? ageLabels.indexOf(ctx.filter.age)
      : undefined;
  const place = typeof look.selected === "number" ? site.name : province;
  return (
    <aside className="mapActions" aria-label={tr("Actions")}>
      <button
        className="actionTitle"
        aria-expanded={!collapsed}
        onClick={toggle}
      >
        <Zap size={17} />
        {tr("Actions")}
        {collapsed ? <Plus size={16} /> : <Minus size={16} />}
      </button>
      <div hidden={collapsed}>
        <div className="actionContext">
          <strong>
            {place} · {ctx.label}
          </strong>
          <span>{tr("Province-wide · {0}", province)}</span>
          <label>
            {tr("Product")}
            <select
              aria-label={tr("Product")}
              value={line}
              onChange={(e) => setLine(+e.target.value)}
            >
              {ctx.lines.map((l) => (
                <option key={l} value={l}>
                  {tr(world.lines[l])}
                </option>
              ))}
            </select>
          </label>
        </div>
        {forecast && (
          <button className="actionRow" onClick={forecast}>
            <CloudSun size={16} />
            {tr("Weather forecast")}
            <ArrowUpRight size={16} />
          </button>
        )}
        {sections.map(([key, Icon, title]) => (
          <section key={key}>
            <button
              className="actionRow"
              aria-expanded={section === key}
              onClick={() => expand(section === key ? undefined : key)}
            >
              <Icon size={16} />
              {tr(title)}
              <ChevronDown size={16} />
            </button>
            <div className="actionForm" hidden={section !== key}>
              {key === "campaign" ? (
                <Campaign
                  key={line}
                  g={g}
                  ctx={ctx}
                  line={line}
                  visible={!collapsed && section === key}
                />
              ) : key === "pricing" ? (
                <Pricing key={line} g={g} ctx={ctx} line={line} />
              ) : (
                <>
                  <span>
                    {[
                      province,
                      tr(world.lines[line]),
                      age !== undefined && ageLabels[age],
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <button
                    className="secondary"
                    onClick={() => reviewClaims(line, site.area, age)}
                  >
                    {tr("Open Data room")} <ArrowUpRight size={14} />
                  </button>
                </>
              )}
            </div>
          </section>
        ))}
      </div>
    </aside>
  );
}

function Campaign({ g, ctx, line, visible }: Selection & { visible: boolean }) {
  const [query, search] = useState("");
  const [key, choose] = useState("");
  const [weeks, duration] = useState(8);
  const [budget, spend] = useState(1);
  const [scheduled, confirm] = useState<{ name: string; start: number }>();
  const down = dataDown(g);
  const staff = g.teams[3].count;
  const pick = useMemo(
    () =>
      visible && !key && staff && !down
        ? analystPick(g, ctx, line, weeks, budget)
        : undefined,
    [
      visible,
      key,
      staff,
      down,
      g,
      ctx,
      line,
      weeks,
      budget,
      g.prevention.length,
      g.cash,
    ],
  );
  const { matches, others } = useMemo(() => {
    const related = new Set(relatedCampaigns(ctx, line));
    const all = initiatives.filter(
      (x) => x.targets[line] && catalogueMatches(x, query),
    );
    return {
      matches: all.filter((x) => related.has(x)),
      others: all.filter((x) => !related.has(x)),
    };
  }, [ctx, line, query]);
  const options = [...matches, ...others];
  const x = initiative[key];
  const preview = useMemo(
    () =>
      visible && x ? mapPlan(g, x, ctx.area, line, weeks, budget) : undefined,
    [visible, g, x, ctx, line, weeks, budget, g.prevention.length, g.cash],
  );
  function select(id: string) {
    choose(id);
    confirm(undefined);
  }
  if (!visible) return null;
  const q = preview?.quote;
  const benefit = q && campaignBenefit(q.saved - q.total);
  const forecast = Math.max(0, Math.min(365, g.p.years * 365 - g.day));
  return (
    <>
      {x ? (
        <button
          className="campaignChoice"
          aria-label={tr("Change campaign · {0}", pv(x.name))}
          onClick={() => select("")}
        >
          {pv(x.name)} <Search size={16} />
        </button>
      ) : (
        <>
          {scheduled ? (
            <strong role="status" className="good">
              {tr(
                "Scheduled {0} for {1}",
                pv(scheduled.name),
                date(scheduled.start - 1),
              )}
            </strong>
          ) : pick ? (
            <button
              className="analystPick"
              onClick={() => {
                search("");
                select(pick.key);
              }}
            >
              <span>
                {tr(
                  "Analyst pick · Net benefit · {0}",
                  campaignBenefit(pick.net).label,
                )}
              </span>
              <strong>{pv(initiative[pick.key].name)}</strong>
            </button>
          ) : (
            <span>
              {down
                ? pv("Reports are paused during the data outage.")
                : !staff
                  ? tr("Hire an analyst for recommendations.")
                  : tr("No profitable match found.")}
            </span>
          )}
          <label className="actionSearch">
            <Search size={15} />
            <input
              type="search"
              aria-label={tr("Search catalogue")}
              placeholder={tr("Search catalogue")}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {query.trim() ? (
            <div className="campaignResults">
              {!options.length && (
                <span role="status">{tr("No matches for this product")}</span>
              )}
              {options.map((o) => (
                <button key={o.id} onClick={() => select(o.id)}>
                  {pv(o.name)}
                </button>
              ))}
            </div>
          ) : (
            <select
              aria-label={tr("Campaign")}
              value={key}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">{tr("Choose a campaign")}</option>
              {matches.length && others.length ? (
                <>
                  <optgroup label={ctx.label}>
                    {matches.map((o) => (
                      <option key={o.id} value={o.id}>
                        {pv(o.name)}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={tr("Other campaigns")}>
                    {others.map((o) => (
                      <option key={o.id} value={o.id}>
                        {pv(o.name)}
                      </option>
                    ))}
                  </optgroup>
                </>
              ) : (
                options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {pv(o.name)}
                  </option>
                ))
              )}
            </select>
          )}
          {options.length > 0 && (
            <button
              className="secondary"
              onClick={() =>
                openPrevention(
                  mapPlan(
                    g,
                    pick && !query ? initiative[pick.key] : options[0],
                    ctx.area,
                    line,
                    weeks,
                    budget,
                  ).plan,
                )
              }
            >
              {tr("Open full planner")} <ArrowUpRight size={14} />
            </button>
          )}
        </>
      )}
      {preview && q && benefit && (
        <>
          <span>{pv(x.info)}</span>
          <div className="actionPair">
            <label>
              {pv("Duration")}
              <select value={weeks} onChange={(e) => duration(+e.target.value)}>
                {durations.map((w) => (
                  <option value={w} key={w}>
                    {pv("{0} weeks", w)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {pv("Budget")}
              <select value={budget} onChange={(e) => spend(+e.target.value)}>
                {budgets.map((b, i) => (
                  <option value={i} key={i}>
                    {pv(b)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <span>
            {date(preview.plan.start - 1)} ·{" "}
            {grouped(x.type === 0 ? q.count : q.policies)}{" "}
            {pv(x.type === 0 ? "residents in scope" : "eligible policies")}
          </span>
          <dl>
            <dt>{pv("Estimated cost")}</dt>
            <dd>{money(q.total)}</dd>
            {!!q.unit && (
              <>
                <dt>{tr("Grant limit")}</dt>
                <dd>{money(preview.plan.cap)}</dd>
              </>
            )}
            <dt>{pv("Forecast period")}</dt>
            <dd>{pv("{0} days", forecast)}</dd>
            <dt>{pv("Net claims benefit")}</dt>
            <dd className={benefit.color}>{benefit.label}</dd>
          </dl>
          {q.error ? (
            <span className="bad">{pv(q.error)}</span>
          ) : (
            q.setup + q.daily * weeks * 7 + preview.plan.cap > g.cash && (
              <span className="bad">
                {pv("Maximum spending exceeds available cash.")}
              </span>
            )
          )}
          <button
            className="primary"
            disabled={!!q.error || !!g.ending}
            onClick={() => {
              const before = g.prevention.length;
              dispatch({ kind: "prevent", plan: preview.plan });
              if (g.prevention.length > before) {
                confirm({ name: x.name, start: preview.plan.start });
                choose("");
                search("");
              }
            }}
          >
            {pv("Schedule campaign")}
          </button>
          <button
            className="secondary"
            onClick={() => openPrevention(preview.plan)}
          >
            {tr("Open full planner")} <ArrowUpRight size={14} />
          </button>
        </>
      )}
    </>
  );
}

const adjustment = (f: number) =>
  (f > 1 ? "+" : "") + Math.round((f - 1) * 100) + "%";
function Pricing({ g, ctx, line }: Selection) {
  const [draft, set] = useState<number>();
  const area = ctx.area,
    product = tr(world.lines[line]),
    province = tr(world.cities[area].label);
  const x = g.products[line];
  if (!x || x.partner !== undefined)
    return (
      <>
        <span>{tr("{0} is not on sale", product)}</span>
        <button className="secondary" onClick={() => reviewProduct(line)}>
          {tr("Open product")} <ArrowUpRight size={14} />
        </button>
      </>
    );
  const current = regionFactor(x, area),
    next = draft ?? current;
  return (
    <>
      <span>{tr("New policies and renewals throughout {0}.", province)}</span>
      <div className="priceDraft">
        <button
          className="secondary"
          aria-label={tr("Lower {0} price in {1}", product, province)}
          disabled={next <= REGION_MIN}
          onClick={() => set(snapRegion(next - REGION_STEP))}
        >
          <Minus size={15} />
        </button>
        <output>
          {next === current
            ? adjustment(current)
            : adjustment(current) + " → " + adjustment(next)}
        </output>
        <button
          className="secondary"
          aria-label={tr("Raise {0} price in {1}", product, province)}
          disabled={next >= REGION_MAX}
          onClick={() => set(snapRegion(next + REGION_STEP))}
        >
          <Plus size={15} />
        </button>
      </div>
      <span>{tr("Regional base premium")}</span>
      <strong>
        {money(current * x.base)}{" "}
        {next !== current && "→ " + money(next * x.base)}
      </strong>
      <button
        className="primary"
        disabled={next === current || !!g.ending}
        onClick={() => {
          dispatch({ kind: "region", area, line, value: next });
          set(undefined);
        }}
      >
        {tr("Apply price")}
      </button>
    </>
  );
}
