import { Metrics } from "../../components/Metrics";
import { availableProducts } from "../../engine/productLicences";
import { usePhone } from "../../components/usePhone";
import { RivalRates } from "./RivalRates";
import { MarketCycle } from "./MarketCycle";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  LockKeyhole,
  ChevronDown,
  ShieldCheck,
  MapPin,
  RotateCcw,
  Plus,
  X,
  Layers,
  BriefcaseMedical,
  Plane,
  Luggage,
  Snowflake,
  Camera,
  CarFront,
} from "lucide-react";
import {
  catalogue,
  moduleOf,
  validSchedule,
  type Module,
  type ModuleSpec,
} from "../../engine/coverage";
import { lineIcons } from "../../components/lineIcons";
import { Help } from "../../components/Help";
import { operatingBudget } from "../../engine/review";
import { costPressure, economicYear } from "../../engine/economy";
import { Inflation } from "../../components/Inflation";
import { opportunity } from "../../engine/underwriting";
import {
  lineMeasures,
  LOCAL_PRICING,
  REGIONAL_PRICING,
} from "../../engine/risk";
import {
  moduleLimitRange,
  modulePriceMax,
  productLimits,
} from "../../engine/productLimits";
import {
  useGame,
  announceProduct,
  dispatch,
  reviewClaims,
  productFocus,
} from "../../stores/game";
import { regionalAdvice } from "../../engine/analystAdvice";
import { money, pct, rounded, grouped, decimal } from "../../lib/format";
import {
  type Product,
  world,
  clamp,
  regionFactor,
  changeRegion,
  sameRegionalPrices,
  market,
  protection,
} from "../../engine/model";
import { Slider } from "../../components/Slider";
import { Toggle } from "../../components/Toggle";
import { translator } from "../../lib/i18n";
import { Repricing } from "../../components/Repricing";
import { repricingSchedule } from "../../engine/repricing";
import { openingSchedule } from "./openingSchedule";
import { RegionalSliders } from "./RegionalSliders";

const tr = translator("products");

const tip = {
  background: "#101827",
  border: "1px solid #536078",
  borderRadius: 6,
  color: "white",
};

function NationalMarket({
  line,
  forecast: f,
}: {
  line: number;
  forecast: ReturnType<typeof opportunity>;
}) {
  function ring(
    label: string,
    count: number,
    total: number,
    detail: string,
    color: string,
  ) {
    const percent = total ? (100 * count) / total : 0;
    const value = !total
      ? "—"
      : percent > 0 && percent < 0.01
        ? "<0.01%"
        : percent < 1
          ? grouped(Number(percent.toFixed(2))) + "%"
          : pct(percent);
    return (
      <div role="img" aria-label={`${tr(label)} ${tr(value)}, ${tr(detail)}`}>
        <div className="marketRing">
          <svg viewBox="0 0 60 60" aria-hidden="true">
            <circle cx="30" cy="30" r="27" stroke="var(--line)" />
            <circle
              cx="30"
              cy="30"
              r="27"
              stroke={color}
              pathLength="100"
              strokeDasharray={`${Math.min(percent, 100)} 100`}
            />
          </svg>
          <b>{tr(value)}</b>
        </div>
        <div>
          <strong>{tr(label)}</strong>
          <p>{tr(detail)}</p>
        </div>
      </div>
    );
  }
  return (
    <div
      className="nationalMarket"
      role="group"
      aria-label={tr("National market")}
    >
      {ring(
        "Market share",
        f.active,
        f.total,
        tr("{0} active · {1} insurable", rounded(f.active), rounded(f.total)),
        "#67d6b7",
      )}
      {ring(
        "Reachable",
        f.reachable,
        f.total,
        tr(
          "{0} in reach · {1} excluded",
          rounded(f.reachable),
          rounded(f.excluded),
        ),
        "#79b6ff",
      )}
      {ring(
        "Country demand",
        f.expectedPolicies,
        f.expectedQuotes,
        tr(
          "{0} sales from {1} quotes",
          rounded(f.expectedPolicies),
          rounded(f.expectedQuotes),
        ),
        "var(--gold)",
      )}
      <MarketCycle line={line} />
    </div>
  );
}

// Untouched drafts share one forecast with the product on sale.
function sameTerms(a: Product, b: Product) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every(
    (key) =>
      JSON.stringify(a[key as keyof Product]) ===
      JSON.stringify(b[key as keyof Product]),
  );
}

function moduleDefaultLimit(spec: ModuleSpec, parent?: Module) {
  return spec.kind === "item" && parent
    ? Math.min(parent.limit, spec.limit)
    : spec.limit;
}

export function Editor({ line, visible }: { line: number; visible: boolean }) {
  const phone = usePhone();
  const [expanded, setExpanded] = useState(false);
  const g = useGame(),
    product = g.products[line],
    avg = market(g, line);
  const {
    rate: { min, max },
    excess: deductible,
  } = productLimits(line);
  const start = openingSchedule(g, line);
  const baseline = product ?? start;
  const current = {
    ...start,
    ...product,
    // Older schedules keep their object prices until the player saves this draft.
    modules: (product?.modules ?? start.modules).map(
      ({ byObject, ...module }) => module,
    ),
    base: clamp(Math.round(baseline.base), min, max),
  };
  const [x, set] = useState(current);
  const pricesChanged = !sameRegionalPrices(x, current);
  const changed =
    product &&
    (x.base !== current.base ||
      x.cover !== current.cover ||
      x.excess !== current.excess ||
      pricesChanged ||
      JSON.stringify(x.modules) !== JSON.stringify(current.modules) ||
      JSON.stringify(x.measures ?? []) !==
        JSON.stringify(current.measures ?? []));
  const [note, notify] = useState("");
  const [renewals, setRenewals] = useState<ReturnType<
    typeof repricingSchedule
  > | null>(null);
  const review = useRef<HTMLDivElement>(null);
  const regional = g.unlocked.includes(REGIONAL_PRICING);
  const split = g.unlocked.includes(LOCAL_PRICING);
  const lead =
    regional && productFocus.line === line && productFocus.area !== undefined
      ? regionalAdvice(g).find(
          (a) => a.line === line && a.area === productFocus.area,
        )
      : undefined;
  useEffect(() => {
    review.current?.scrollIntoView?.({ block: "center" });
  }, [productFocus]);
  const items = catalogue[line];
  // A regional adjustment alone must preserve older schedules and exact base prices.
  const termsEdited = useRef(false);
  const update = (patch: Partial<Product>) => {
    if (!("regions" in patch || "localPrices" in patch))
      termsEdited.current = true;
    set({ ...x, ...patch, modules: patch.modules ?? x.modules });
    notify("");
  };
  const modify = (m: Module, patch: Partial<Module>) =>
    update({
      modules: x.modules.map((v) => (v === m ? { ...m, ...patch } : v)),
    });
  const ok =
    validSchedule(line, x) &&
    x.excess < g.p["sev" + line] &&
    x.base >= min &&
    x.base <= max;
  // Another product view is open. Keep the draft without forecasting it daily.
  if (!visible) return null;
  const locked = !product && availableProducts(g) <= 0;
  const budget = operatingBudget(g);
  const regionalOnly =
    product &&
    !termsEdited.current &&
    (pricesChanged ||
      (productFocus.line === line && productFocus.area !== undefined));
  const draftTerms = regionalOnly
    ? { ...product, regions: x.regions, localPrices: x.localPrices }
    : x;
  const forecast = opportunity(g, line, draftTerms),
    unchanged = sameTerms(draftTerms, baseline),
    previous = unchanged ? forecast : opportunity(g, line, baseline);
  const prices = new Set(
    Array.from({ length: 31 }, (_, i) => avg * (0.5 + i / 30)),
  );
  prices.add(draftTerms.base);
  prices.add(baseline.base);
  for (const rates of g.rivals) {
    prices.add(rates[line] * 0.95);
    prices.add(rates[line] * 1.05);
  }
  prices.add(Math.min(avg * 0.5, x.base * 0.9));
  prices.add(Math.max(avg * 1.5, x.base * 1.1));
  const curve = [...prices]
    .sort((a, b) => a - b)
    .map((price) => {
      const demand = 100 * forecast.demandAt(price);
      return {
        price,
        demand,
        saved: unchanged ? demand : 100 * previous.demandAt(price),
      };
    });
  const draft = curve.find((v) => v.price === draftTerms.base)!;
  const measures = lineMeasures(line),
    available = measures.filter(
      (m) => g.unlocked.includes(m.id) || x.measures?.includes(m.id),
    );
  const undiscovered = measures.filter((m) => !available.includes(m));
  const severity = g.p["sev" + line],
    low = protection(g.p, x.cover, x.excess, severity) < 0.15;
  const pressure = costPressure(g, line);
  const economy = economicYear(g.seed, g.period);
  const extraPressure = economy.pressure.lines.includes(line)
    ? economy.pressure.points
    : 0;
  function metric(
    label: string,
    current: number | null,
    prior: number | null,
    unit = "count",
    lower = false,
    detail?: ReactNode,
  ) {
    const delta = current === null || prior === null ? null : current - prior;
    const show = (v: number) =>
      unit === "money"
        ? money(v, true)
        : unit === "pct"
          ? pct(v)
          : grouped(Math.round(v));
    return (
      <div>
        <p>{tr(label)}</p>{" "}
        <div>
          <strong>{current === null ? "—" : show(current)}</strong>
          {delta !== null && Math.abs(delta) > 0.05 && (
            <b className={delta > 0 !== lower ? "good" : "bad"}>
              {delta > 0 ? "+" : "−"}
              {tr(
                unit === "pct"
                  ? decimal(Math.abs(delta), 1) + " pp"
                  : show(Math.abs(delta)),
              )}
            </b>
          )}
        </div>
        {tr(detail)}
      </div>
    );
  }
  function save() {
    if (!ok || locked) return;
    if (!dispatch({ kind: "product", line, value: draftTerms })) return;
    if (!product) return announceProduct(line);
    setRenewals(repricingSchedule(g, line));
    notify("Changes saved");
  }
  function reset() {
    set(current);
    termsEdited.current = false;
    notify("");
  }
  const submit = (
    <div className="tariffActions">
      {changed && (
        <button
          className="sliderReset"
          aria-label={tr("Reset to saved pricing")}
          title={tr("Reset to saved pricing")}
          onClick={reset}
        >
          <RotateCcw size={13} />
        </button>
      )}
      <button
        disabled={!ok || locked}
        aria-describedby={locked ? "product-licence" : undefined}
        className="primary tariffSubmit"
        onClick={save}
      >
        {tr(
          locked ? "Licence full" : product ? "Save pricing" : "Launch product",
        )}{" "}
        {locked ? <LockKeyhole size={16} /> : <ArrowUpRight size={18} />}
      </button>
    </div>
  );
  return (
    <div className="tariff stack">
      <section className="tariffForecast">
        <div>
          <div className="tariffTitle">
            <h3>{tr("Demand curve")}</h3>
            <span>
              <b className="amber">{tr("━ Draft")}</b>　┄{" "}
              {tr(product ? "On sale" : "Preset")}
            </span>
          </div>
          <div className="chart">
            <ResponsiveContainer>
              <AreaChart
                data={curve}
                margin={{ top: 34, right: 21, bottom: 0, left: 0 }}
              >
                <CartesianGrid vertical={false} stroke="#35435a" />
                <XAxis
                  type="number"
                  domain={["dataMin", "dataMax"]}
                  dataKey="price"
                  tickFormatter={(p) => money(p)}
                />
                <YAxis width={47} unit="%" domain={[0, 100]} />
                <Tooltip
                  contentStyle={tip}
                  labelFormatter={(v) => money(Number(v))}
                  formatter={(v, n) => [
                    pct(Number(v)),
                    tr(n === "demand" ? "Draft" : "Baseline"),
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="demand"
                  stroke="#f2b33d"
                  fill="#f2b33d23"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="saved"
                  stroke="#a8b4c8"
                  strokeDasharray="4 4"
                  fill="transparent"
                  isAnimationActive={false}
                />
                <RivalRates game={g} line={line} />
                <ReferenceLine
                  x={draft.price}
                  stroke="#f2b33d"
                  strokeDasharray="3 4"
                />
                <ReferenceDot
                  className="draft-demand"
                  x={draft.price}
                  y={draft.demand}
                  r={5}
                  fill="#f2b33d"
                  stroke="#111827"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p>
            <b className="amber">
              {money(x.base)} {tr("· Estimated demand")} {pct(draft.demand)}
            </b>{" "}
            {tr("· Market")} {money(avg)}
          </p>
        </div>
        {phone && (
          <button
            className="forecastToggle"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {tr("Forecast & market share")}
            <ChevronDown size={16} />
          </button>
        )}
        {(!phone || expanded) && (
          <>
            <div className="tariffMetrics statCards" aria-live="polite">
              {metric(
                "Expected policies",
                forecast.expectedPolicies,
                previous.expectedPolicies,
              )}
              {metric(
                "Projected annual direct premium",
                forecast.expectedPremium,
                previous.expectedPremium,
                "money",
              )}
              {metric(
                "Est. loss ratio",
                forecast.lossRatio,
                previous.lossRatio,
                "pct",
                true,
                <>
                  <p>
                    {money(forecast.expectedLoss, true)} {tr("expected claims")}
                  </p>
                  {pressure > 0 && (
                    <p>
                      <span className="amber">
                        {tr("Replacement costs +")}
                        {pct(pressure)}
                      </span>
                    </p>
                  )}
                </>,
              )}
              {metric(
                "Renewals",
                forecast.renewalRate === null
                  ? null
                  : forecast.renewalRate * 100,
                previous.renewalRate === null
                  ? null
                  : previous.renewalRate * 100,
                "pct",
              )}
            </div>
            <NationalMarket line={line} forecast={forecast} />
          </>
        )}
      </section>
      <div className="tariffGrid">
        <div className="tariffColumn">
          <section>
            <div className="tariffTitle">
              <h3>
                {tr(world.lines[line])} ·{" "}
                {tr(product ? "Active product" : "New product")}
                {line === 2 && (
                  <Help label={tr("Bike value and theft")}>
                    {tr(
                      "Higher-value bikes cost more to insure. Value falls by 10% of the purchase price per year, down to 60%. Theft risk doubles in the first year. Theft cover uses the value at the start of the policy year, subject to your cover, limit and excess.",
                    )}
                  </Help>
                )}
              </h3>
              {product && note && <span className="good">{tr(note)}</span>}
            </div>
            {!product && pressure > 0 && (
              <Inflation seed={g.seed} period={g.period}>
                <Metrics
                  items={[
                    extraPressure > 0 && [
                      tr("Temporary costs"),
                      <span className="amber">
                        {tr("+{0} pp", extraPressure)}
                      </span>,
                    ],
                    extraPressure > 0 && [
                      tr("Claims costs since launch"),
                      "+" + pct(pressure),
                    ],
                  ]}
                />
                {extraPressure > 0 &&
                  economy.pressure.source &&
                  economy.pressure.related.includes(line) &&
                  tr(
                    "Linked to the “{0}” period.",
                    tr(economy.pressure.source),
                  )}
              </Inflation>
            )}
            <div className="tariffTerms">
              <Slider
                title={tr("Annual base premium")}
                min={min}
                max={max}
                value={x.base}
                set={(base) => update({ base })}
                unit="€"
                info={tr(
                  "New products start at the average of both rivals’ prices, rounded to the nearest euro within the slider range. Optional modules, region and household details affect the final premium. Claim-free customers automatically receive a {0} discount.",
                  pct(g.p.noClaim * 100),
                )}
              />
              <Slider
                title={tr("Cover")}
                min={10}
                max={100}
                value={Math.round(x.cover * 100)}
                set={(v) => update({ cover: v / 100 })}
                unit="%"
                info={tr(
                  "Reimbursement share of eligible damage before the incident limit and excess.",
                )}
              />
              <Slider
                title={tr("Deductible")}
                min={deductible.min}
                max={deductible.max}
                value={x.excess}
                set={(excess) => update({ excess })}
                unit="€"
                info={tr("Excess deducted once after applying limits.")}
              />
            </div>
            <p className="lineContribution">
              <strong>
                {tr("Annual contribution")} {money(forecast.contribution, true)}
              </strong>
              <Help label={tr("Annual contribution")}>
                <strong>
                  {tr(world.lines[line])} {tr("· Annual forecast")}
                </strong>
                <dl className="pricingBreakdown">
                  <dt>{tr("Direct premium")}</dt>
                  <dd>{money(forecast.expectedPremium)}</dd>
                  <dt>{tr("Expected claims")}</dt>
                  <dd>{money(-forecast.expectedLoss || 0)}</dd>
                  <dt>{tr("Direct costs incl. processing")}</dt>
                  <dd>{money(-forecast.expectedDirectCosts || 0)}</dd>
                  <dt>{tr("Annual contribution")}</dt>
                  <dd>{money(forecast.contribution)}</dd>
                </dl>
                {tr(
                  "This product contributes toward company running costs. New business earns gradually through the year.",
                )}
              </Help>
              <span>
                {tr("Company running costs")} {money(budget.total, true)}
                {tr("/yr")}
              </span>
              <Help label={tr("Company running costs")}>
                <strong>{tr("Company · Annual budget")}</strong>
                <dl className="pricingBreakdown">
                  <dt>{tr("Company payroll")}</dt>
                  <dd>{money(budget.payroll)}</dd>
                  <dt>{tr("Rent, overhead and upkeep")}</dt>
                  <dd>{money(budget.other)}</dd>
                  <dt>{tr("Company running costs")}</dt>
                  <dd>{money(budget.total)}</dd>
                </dl>
                {tr(
                  "All products share these costs. Their combined contributions need to cover them, with room for other expenses and shocks.",
                )}
              </Help>
            </p>
            {!ok && (
              <p className="bad">
                {tr(
                  "Include a main peril. Set positive whole-euro charges and limits above the excess. Upgrades must raise the parent limit. Item limits must fit inside it and still pay after reimbursement and excess.",
                )}
              </p>
            )}
            {low && (
              <p className="amber">
                {tr(
                  "Low protection · Check reimbursement and deductible against your limits.",
                )}
              </p>
            )}
            {!draft.demand && (
              <p className="bad">
                {tr("Buyers stop at 50% above market after adjustments.")}
              </p>
            )}
            {!phone && submit}
            {renewals && (
              <Repricing
                line={line}
                data={renewals}
                close={() => setRenewals(null)}
              />
            )}
          </section>
          <section>
            <div className="tariffTitle">
              <h3>
                <Layers size={16} /> {tr("Coverage modules")}
              </h3>
              <span>{tr("Per incident · before excess")}</span>
            </div>
            <div className="moduleRow moduleHead">
              <span>{tr("Module")}</span>
              <span>{tr("Cover")}</span>
              <span>{tr("Limit")}</span>
              <span>{tr("Extra €/yr")}</span>
              <span>{tr("Take-up")}</span>
            </div>
            {x.modules.map((m) => {
              const s = items.find((v) => v.id === m.id)!;
              const parent = x.modules.find((v) => v.id === "p" + s.peril);
              const saved = product?.modules?.find((v) => v.id === m.id);
              const defaultLimit = moduleDefaultLimit(s, parent);
              const priceMax = Math.max(
                modulePriceMax(g.p, line, s),
                saved?.price ?? 0,
              );
              const Icon =
                line === 3
                  ? [BriefcaseMedical, Plane, Luggage][s.peril]
                  : lineIcons[line];
              return (
                <div className="moduleRow" key={m.id}>
                  <span>
                    <Icon size={15} />
                    {tr(s.name)}
                    <Help label={tr(s.name)}>{tr(s.note)}</Help>
                  </span>
                  <select
                    aria-label={tr("{0} cover", tr(s.name))}
                    className={m.mode === "included" ? "good" : "amber"}
                    value={m.mode}
                    onChange={(e) => {
                      const mode = e.target.value as Module["mode"];
                      update({
                        modules: x.modules.map((v) =>
                          v === m ||
                          (mode === "optional" &&
                            s.kind === "main" &&
                            items.find((i) => i.id === v.id)?.peril === s.peril)
                            ? { ...v, mode }
                            : v,
                        ),
                      });
                    }}
                  >
                    <option
                      disabled={
                        s.kind !== "main" && parent?.mode === "optional"
                      }
                      value="included"
                    >
                      {tr("Included")}
                    </option>
                    <option value="optional">{tr("Optional")}</option>
                  </select>
                  <Slider
                    title={tr("{0} limit", tr(s.name))}
                    {...moduleLimitRange(
                      g.p,
                      line,
                      s,
                      saved?.limit ?? s.limit,
                      defaultLimit,
                      m.limit,
                    )}
                    unit="€"
                    value={m.limit}
                    resetValue={defaultLimit}
                    set={(limit) => modify(m, { limit })}
                  />
                  {m.mode === "optional" ? (
                    <Slider
                      title={tr("{0} extra premium", tr(s.name))}
                      unit="€"
                      min={1}
                      max={priceMax}
                      value={m.price}
                      resetValue={s.price}
                      set={(price) => modify(m, { price })}
                    />
                  ) : (
                    <span>—</span>
                  )}
                  <span data-label={tr("Take-up")}>
                    {forecast.expectedPolicies
                      ? pct(100 * (forecast.uptake[m.id] ?? 0))
                      : "—"}
                  </span>
                  <button
                    aria-label={tr("Remove {0}", tr(s.name))}
                    onClick={() =>
                      update({
                        modules: x.modules.filter(
                          (v) =>
                            v !== m &&
                            (s.kind !== "main" ||
                              items.find((i) => i.id === v.id)?.peril !==
                                s.peril),
                        ),
                      })
                    }
                  >
                    <X size={15} />
                  </button>
                </div>
              );
            })}
            <p>
              {tr(
                "Changes apply at sale or renewal. Pending applications keep their quote.",
              )}
            </p>
          </section>
          <section>
            <h3>{tr("Available modules")}</h3>
            <div className="moduleChoices">
              {items
                .filter((s) => !x.modules.some((m) => m.id === s.id))
                .map((s) => {
                  const Icon =
                    s.id === "winter"
                      ? Snowflake
                      : s.id === "hire"
                        ? CarFront
                        : s.id === "electronics"
                          ? Camera
                          : lineIcons[line];
                  const parent = x.modules.find((m) => m.id === "p" + s.peril);
                  const conflict =
                    (s.id === "electronics" &&
                      x.modules.some((v) => v.id === "bag-plus")) ||
                    (s.id === "bag-plus" &&
                      x.modules.some((v) => v.id === "electronics")) ||
                    (s.id === "ground" && x.measures?.includes("home-ground"));
                  const disabled = (s.kind !== "main" && !parent) || conflict;
                  return (
                    <div key={s.id}>
                      <b>
                        <Icon size={16} />
                        {tr(s.name)}
                      </b>
                      <p>
                        {tr(
                          conflict
                            ? "Conflicting terms"
                            : disabled
                              ? "Requires " + items[s.peril].name
                              : s.note,
                        )}
                      </p>
                      <button
                        disabled={disabled}
                        aria-label={tr("Add {0}", tr(s.name))}
                        onClick={() =>
                          update({
                            modules: [
                              ...x.modules,
                              {
                                ...moduleOf(s, "optional"),
                                limit: moduleDefaultLimit(s, parent),
                              },
                            ],
                          })
                        }
                      >
                        <Plus size={14} /> {tr("Add")}
                      </button>
                    </div>
                  );
                })}
            </div>
            {x.modules.length === items.length && (
              <p>{tr("All modules added.")}</p>
            )}
          </section>
        </div>
        <div className="tariffColumn tariffRail">
          <section>
            <div className="tariffTitle">
              <h3>
                <MapPin size={17} /> {tr("Regional prices")}
                <Help label={tr("Regional prices")}>
                  {tr(
                    !regional
                      ? "In the Data room, split claims by province and study a difference in Scan. One finding unlocks regional prices for all products."
                      : !split
                        ? "Adjust each province in five-point steps. Open the provincial study in Studies to research separate city and outskirts prices."
                        : "City covers the provincial capital. Outskirts covers all towns and villages. The regional slider moves both rates in five-point steps, up to each limit.",
                  )}
                </Help>
              </h3>
              {regional ? (
                <button
                  className="sliderReset"
                  aria-label={tr("Reset regional prices")}
                  title={tr("Reset regional prices")}
                  onClick={() =>
                    update({ regions: undefined, localPrices: undefined })
                  }
                >
                  <RotateCcw size={13} />
                </button>
              ) : (
                <button className="link" onClick={() => reviewClaims(line, -1)}>
                  <LockKeyhole size={13} /> {tr("Data room ↗")}
                </button>
              )}
            </div>
            <Metrics
              items={[
                [
                  tr(
                    forecast.active
                      ? "Book concentration"
                      : "Market concentration",
                  ),
                  world.cities[forecast.region].name +
                    " " +
                    pct(forecast.share * 100),
                  forecast.share,
                ],
              ]}
            />
            {lead && (
              <div ref={review} className="decisionPreview">
                <b>
                  {tr(
                    "{0} · Reported loss ratio {1}",
                    world.cities[lead.area].name,
                    pct(100 * lead.ratio),
                  )}
                </b>
                <p>
                  {tr(
                    "Check the demand curve before saving. Existing customers keep their price until renewal.",
                  )}
                </p>
                <button
                  type="button"
                  className="secondary small"
                  disabled={regionFactor(x, lead.area) === lead.target}
                  onClick={() =>
                    update(changeRegion(x, lead.area, lead.target))
                  }
                >
                  {tr(
                    "Preview +{0}% in {1}",
                    Math.round((lead.target - 1) * 100),
                    world.cities[lead.area].name,
                  )}
                </button>
              </div>
            )}
            {regional && (
              <RegionalSliders
                split={split}
                product={draftTerms}
                update={update}
              />
            )}
            {regional && !split && (
              <p>
                <LockKeyhole size={13} /> {tr("City and outskirts prices")}
              </p>
            )}
          </section>
          <section data-guide="measures">
            <div className="tariffTitle">
              <h3>
                <ShieldCheck size={17} /> {tr("Risk measures")}
              </h3>
              <span>
                {x.measures?.length ?? 0} {tr("active ·")}{" "}
                <button className="link" onClick={() => reviewClaims(line, -1)}>
                  {tr("Data room ↗")}
                </button>
              </span>
            </div>
            {available.map((m) => (
              <Toggle
                key={m.id}
                title={tr(m.name)}
                info={
                  tr(m.info) +
                  (m.id === "home-ground" &&
                  x.modules.some((v) => v.id === "ground")
                    ? tr(" · Removes the Groundwater module")
                    : "") +
                  (m.cost ? " · " + money(m.cost) + tr("/year") : "")
                }
                value={x.measures?.includes(m.id) ?? false}
                set={(v) =>
                  update({
                    measures: v
                      ? [...(x.measures ?? []), m.id]
                      : x.measures?.filter((i) => i !== m.id),
                    ...(m.flag && { [m.flag]: v }),
                    ...(m.id === "home-ground" &&
                      v && {
                        modules: x.modules.filter((m) => m.id !== "ground"),
                      }),
                  })
                }
              />
            ))}
            {undiscovered.some((m) => !m.project) && (
              <p>
                {undiscovered.filter((m) => !m.project).length}{" "}
                {tr(
                  "undiscovered · Study claims in the Data room to unlock measures.",
                )}
              </p>
            )}
            {undiscovered.some((m) => m.project) && (
              <p>
                {tr("The provider network unlocks one more service option.")}
              </p>
            )}
          </section>
        </div>
      </div>
      {phone && (
        <div className="priceAction">
          <div aria-live="polite">
            <span>{tr(world.lines[line])}</span>
            <strong>{money(x.base)}</strong>
            {note && <span className="good">{tr(note)}</span>}
          </div>
          {submit}
        </div>
      )}
    </div>
  );
}
