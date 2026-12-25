import { useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { usePhone } from "../../components/usePhone";
import { Repricing } from "../../components/Repricing";
import { repricingSchedule } from "../../engine/repricing";
import {
  ArrowUpRight,
  Building2,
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
import { date, grouped, money, rounded } from "../../lib/format";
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
import { OfficeAction } from "./OfficeAction";
import { marketAccess } from "../../engine/offices";

const tr = translator("map");
const pv = translator("prevention");
const sections = [
  ["office", Building2, "Regional office"],
  ["campaign", Megaphone, "Launch campaign"],
  ["pricing", Tags, "Adjust province price"],
  ["research", ChartNoAxesCombined, "Compare in Data room"],
] as const;
type Selection = { g: Game; ctx: ActionContext; line: number };
type PriceMap = {
  markers: HTMLDivElement | null;
  sites: readonly Site[];
  show: (active: boolean) => void;
};

export function Actions({
  g,
  site,
  look,
  overlay,
  collapsed,
  toggle,
  forecast,
  priceMap,
}: {
  g: Game;
  site: Site;
  look: Look;
  overlay?: Extra;
  collapsed: boolean;
  toggle: () => void;
  forecast?: () => void;
  priceMap?: PriceMap;
}) {
  const language = getLanguage();
  const ctx = useMemo(
    () => actionContext(g, site, look, overlay),
    [g, site, look, overlay, g.day, g.book.length, language],
  );
  const [chosenLine, setLine] = useState<number>();
  const line = chosenLine ?? ctx.lines[0];
  const [section, expand] = useState<(typeof sections)[number][0]>();
  // Keep the open section while navigating, but never carry a draft or
  // purchase confirmation into a different location.
  const location =
    typeof look.selected === "number" ? site.id : "province-" + site.area;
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
          <label hidden={section === "office"}>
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
              {key === "office" && (
                <span className="reachBadge" title={tr("Market access")}>
                  {rounded(marketAccess(g, site.area) * 100)}%
                </span>
              )}
              <ChevronDown size={16} />
            </button>
            <div key={location} className="actionForm" hidden={section !== key}>
              {key === "office" ? (
                section === key &&
                !collapsed && <OfficeAction g={g} area={site.area} />
              ) : key === "campaign" ? (
                <Campaign
                  key={line}
                  g={g}
                  ctx={ctx}
                  line={line}
                  visible={!collapsed && section === key}
                />
              ) : key === "pricing" ? (
                <Pricing
                  key={line}
                  g={g}
                  line={line}
                  priceMap={
                    !collapsed && section === key ? priceMap : undefined
                  }
                />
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
function Pricing({
  g,
  line,
  priceMap,
}: Pick<Selection, "g" | "line"> & { priceMap?: PriceMap }) {
  const [regions, edit] = useState<number[]>();
  const phone = usePhone();
  const [renewals, setRenewals] =
    useState<ReturnType<typeof repricingSchedule>>();
  const product = tr(world.lines[line]);
  const x = g.products[line];
  const visible = !!(
    !phone &&
    regions &&
    priceMap?.markers &&
    x &&
    x.partner === undefined
  );
  useLayoutEffect(() => {
    if (!visible || !priceMap) return;
    priceMap.show(true);
    return () => priceMap.show(false);
  }, [visible]);
  if (!x || x.partner !== undefined)
    return (
      <>
        <span>{tr("{0} is not on sale", product)}</span>
        <button className="secondary" onClick={() => reviewProduct(line)}>
          {tr("Open product")} <ArrowUpRight size={14} />
        </button>
      </>
    );
  if (regions && priceMap?.markers) {
    const fields = (
      <div className={phone ? "priceList" : "provincePrices"}>
        {world.cities.map((city, i) => {
          const { x: left, y: top } = priceMap.sites[i];
          const province = tr(city.label);
          const value = regions[i];
          return (
            <label
              key={i}
              style={{
                left: `calc(${left}px * var(--s))`,
                top: `calc(${top}px * var(--s))`,
              }}
            >
              <strong>{province}</strong>
              <b>{adjustment(value)}</b>
              <input
                type="range"
                aria-label={tr("{0} price in {1}", product, province)}
                aria-valuetext={adjustment(value)}
                min={Math.round((REGION_MIN - 1) * 100)}
                max={Math.round((REGION_MAX - 1) * 100)}
                step={REGION_STEP * 100}
                value={Math.round((value - 1) * 100)}
                onChange={(e) => {
                  const prices = [...regions];
                  prices[i] = snapRegion(1 + e.target.valueAsNumber / 100);
                  edit(prices);
                }}
              />
              <small>
                {money(regionFactor(x, i) * x.base)}
                {value !== regionFactor(x, i) && " → " + money(value * x.base)}
              </small>
            </label>
          );
        })}
      </div>
    );
    return (
      <>
        <span>
          {tr(
            phone
              ? "Adjust prices for new policies and renewals."
              : "Adjust prices on the map for new policies and renewals.",
          )}
        </span>
        {phone ? fields : createPortal(fields, priceMap.markers)}
        <button
          className="primary"
          disabled={
            !!g.ending || regions.every((v, i) => v === regionFactor(x, i))
          }
          onClick={() => {
            dispatch({ kind: "product", line, value: { ...x, regions } });
            setRenewals(repricingSchedule(g, line));
            edit(undefined);
          }}
        >
          {tr("Save product")}
        </button>
        <button className="secondary" onClick={() => edit(undefined)}>
          {tr("Cancel")}
        </button>
      </>
    );
  }
  return (
    <>
      {renewals &&
        createPortal(
          <Repricing
            line={line}
            data={renewals}
            close={() => setRenewals(undefined)}
          />,
          document.body,
        )}
      {priceMap?.markers && (
        <button
          className="primary"
          onClick={() => edit(world.cities.map((_, i) => regionFactor(x, i)))}
        >
          <Tags size={15} /> {tr("Set prices")}
        </button>
      )}
    </>
  );
}
