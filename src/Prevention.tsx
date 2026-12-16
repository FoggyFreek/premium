import { Screen } from "./screens";
import { useState, type ReactNode } from "react";
import {
  Armchair,
  Bike,
  Caravan,
  CarFront,
  ChartNoAxesCombined,
  Coins,
  GraduationCap,
  History,
  House,
  Layers,
  Motorbike,
  Plane,
  Shield,
  ShieldCheck,
  Users,
  Wallet,
  TrendingUp,
  Timer,
  Radio,
  PiggyBank,
  type LucideIcon,
  ArrowRight,
  CalendarDays,
  Megaphone,
  Plus,
  Search,
  X,
  Clock3,
} from "lucide-react";
import { useGame, dispatch, money, date, preventionDraft, go } from "./store";
import { world } from "./engine/model";
import { sourceLabels } from "./engine/analytics";
import { segments, perils } from "./engine/risk";
import { bonus, dataDown } from "./engine/systems";
import {
  initiative,
  initiatives,
  types,
  durations,
  budgets,
  type Initiative,
  items,
} from "./engine/initiatives";
import {
  capacity,
  catalogueEstimate,
  defaultPlan,
  quotePlan,
  currentRuns,
  endDay,
  overlaps,
  projectedReach,
  type Plan,
  type Run,
} from "./engine/prevention";
import { recommendations } from "./engine/recommendations";

const number = (n: number) => n.toLocaleString("en-GB");
const reachPercent = (n: number) =>
  n < 0.01 ? "<1%" : Number((100 * n).toFixed(1)) + "%";
const target = (x: Initiative, l: number) => {
  if (l < 0)
    return Object.keys(x.targets).length === 8
      ? "All products"
      : Object.keys(x.targets)
          .map((k) => world.lines[+k])
          .join(" · ");
  return (
    world.lines[l] +
    " · " +
    (x.targets[l].length === 3
      ? "Entire product"
      : x.targets[l].map((k) => perils[l][k]).join(" & "))
  );
};
const audience = (p: Plan) =>
  [
    p.source < 0 ? "All books" : sourceLabels[p.source],
    p.area < 0 ? "National" : world.cities[p.area].name,
    p.segment >= 0 ? segments[p.line][p.segment] : "",
  ]
    .filter(Boolean)
    .join(" · ");
function effects(x: Initiative, s = 1, rep = x.rep * s) {
  const pct = (n: number) => Number(n.toFixed(1)) + "%";
  return [
    x.freq && "Frequency −" + pct(Math.min(40, x.freq * s)),
    x.sev && "Average claim −" + pct(Math.min(35, x.sev * s)),
    x.rep && "Reputation +" + Number(rep.toFixed(2)),
    x.retention && "Retention +" + pct(x.retention * s),
    x.acquisition && "Acquisition +" + pct(x.acquisition * s),
    x.complaints && "Late service complaints −" + pct(x.complaints * s),
  ]
    .filter(Boolean)
    .join(" · ");
}
const productIcons = [
  CarFront,
  Motorbike,
  Bike,
  Plane,
  Caravan,
  House,
  Armchair,
  Shield,
];
const categoryIcons = [Megaphone, GraduationCap, Coins, ShieldCheck, Users];
const tone = (net: number) => (net > 0 ? "good" : net < 0 ? "bad" : "");

function Category({ type }: { type: number }) {
  const Icon = categoryIcons[type];
  return (
    <span className="pvCategory" data-type={type}>
      <Icon size={15} />
      {types[type]}
    </span>
  );
}

function CampaignOption({
  x,
  line,
  edit,
}: {
  x: Initiative;
  line: number;
  edit: (plan: Plan) => void;
}) {
  const g = useGame();
  const plan = defaultPlan(g, x.id);
  if (line >= 0) plan.line = line;
  const Product = productIcons[plan.line] ?? Layers;
  const estimate = catalogueEstimate(g, plan);
  return (
    <article className="box pvOption">
      <div className="pvRow">
        <Category type={x.type} />
        <span className="pvHalf">
          <Clock3 size={14} />
          {Number(estimate.half.toFixed(1))} wk half-life
        </span>
      </div>
      <h2>{x.name}</h2>
      <b className="pvProduct">
        <Product size={16} />
        {target(x, plan.line)}
      </b>
      <p>{x.info}</p>
      <b className="pvImpact">
        {estimate.count
          ? effects(
              x,
              estimate.peak,
              x.rep * estimate.peak * Math.min(1, estimate.count / 1000),
            )
          : "Potential · " + effects(x)}
      </b>
      <div className="pvRow pvOptionFoot">
        {estimate.count ? (
          <span>
            Est. cost <strong>{money(estimate.total)}</strong>
          </span>
        ) : (
          <span>No eligible policies</span>
        )}
        <button className="secondary" onClick={() => edit(plan)}>
          Plan campaign <ArrowRight size={14} />
        </button>
      </div>
    </article>
  );
}

function Stat({
  name,
  value,
  icon: Icon,
  color,
  children,
}: {
  name: string;
  value: string;
  icon?: LucideIcon;
  color?: string;
  children?: ReactNode;
}) {
  return (
    <div>
      <small>
        {Icon && <Icon size={15} />}
        {name}
      </small>
      <strong className={color}>{value}</strong>
      {children}
    </div>
  );
}
function RunCard({
  r,
  history = false,
  edit,
}: {
  r: Run;
  history?: boolean;
  edit: (plan: Plan) => void;
}) {
  const g = useGame(),
    x = initiative[r.key];
  const [confirm, setConfirm] = useState(false);
  const status = r.stopped
    ? "Cancelled"
    : !r.launched
      ? "Scheduled"
      : !r.finished
        ? "Active"
        : r.strength && !history
          ? "Fading"
          : "Completed";
  const days = r.launched ? r.end - r.start + 1 : 0;
  const remaining = Math.max(0, r.end - g.day);
  const grantRemaining =
    r.launched && r.unit
      ? Math.min(r.applications, Math.floor(r.cap / r.unit)) - r.grants
      : 0;
  return (
    <article className="box pvRun">
      <div className="pvRow">
        <div>
          <small>{target(x, r.line)}</small>
          <h2>{x.name}</h2>
        </div>
        <b className="pvTag">{status}</b>
      </div>
      <p>
        {audience(r)} · {budgets[r.budget]} · {r.weeks} weeks
      </p>
      {r.fatigue !== undefined && r.fatigue < 1 && (
        <small className="amber">
          Repeat exposure · {reachPercent(r.fatigue)} of normal reach
        </small>
      )}
      <p>
        {date(r.start - 1)}
        {r.launched || !r.stopped ? " – " + date(r.end - 1) : ""} ·{" "}
        {x.type === 0 && r.policies !== undefined
          ? number(r.count) +
            " residents · " +
            number(r.policies) +
            " policies at launch"
          : number(r.count) + " policies"}
      </p>
      {!r.finished && r.launched && (
        <>
          <progress max={r.weeks * 7} value={g.day - r.start + 1} />
          <p>
            Week {Math.ceil((g.day - r.start + 1) / 7)} of {r.weeks} ·{" "}
            {money(remaining * r.daily + grantRemaining * r.unit)} remaining
          </p>
        </>
      )}
      {(!r.finished || !!r.strength) && (
        <b className="pvImpact">
          {r.launched
            ? effects(x, r.strength, r.credit)
            : "Expected peak · " +
              effects(x, r.peak, x.rep * r.peak * Math.min(1, r.count / 1000))}
        </b>
      )}
      {r.launched && (
        <>
          <p>
            {money(r.spent)} spent
            {r.unit > 0
              ? " · " +
                number(r.grants) +
                " grants · " +
                money(r.cap - r.grants * r.unit) +
                " unused"
              : ""}{" "}
            · {r.half.toFixed(1)} week half-life
          </p>
          <details>
            <summary>
              {money(r.saved)} estimated savings · {money(r.saved - r.spent)}{" "}
              net
            </summary>
            <p>
              Reported claims in the selected audience. Book size and events can
              change. Estimates use the same sampled risks with and without
              prevention.
            </p>
            <div className="pvStats">
              {r.observed.map((v, i) => {
                const span = [
                  Math.min(r.weeks * 7, r.start - 1),
                  Math.min(days, g.day - r.start + 1),
                  Math.min(r.weeks * 7, Math.max(0, g.day - r.end)),
                ][i];
                return (
                  <Stat
                    key={i}
                    name={
                      ["Before", "During", "After"][i] + " · " + span + " days"
                    }
                    value={
                      span
                        ? number(v.claims) + " / " + money(v.gross, true)
                        : "—"
                    }
                  />
                );
              })}
            </div>
          </details>
        </>
      )}
      {!r.finished &&
        !g.ending &&
        (confirm ? (
          <div className="actions">
            <button
              className="danger small"
              onClick={() => dispatch({ kind: "stopPrevention", id: r.id })}
            >
              Confirm cancellation
            </button>
            <button
              className="secondary small"
              onClick={() => setConfirm(false)}
            >
              Keep
            </button>
            <small>Past costs stay paid. Benefits fade.</small>
          </div>
        ) : (
          <button className="link" onClick={() => setConfirm(true)}>
            Cancel campaign
          </button>
        ))}
      {r.finished && !g.ending && (
        <button
          className="secondary small"
          onClick={() =>
            edit({
              ...defaultPlan(g, r.key),
              line: r.line,
              source: r.source,
              segment: r.segment,
              area: r.area,
              budget: r.budget,
              weeks: r.weeks,
              cap: r.cap,
            })
          }
        >
          Plan follow-up <ArrowRight size={14} />
        </button>
      )}
    </article>
  );
}
function BenefitCurve({ weeks, half }: { weeks: number; half: number }) {
  const width = 320,
    height = 64,
    days = weeks * 7;
  const points = Array.from({ length: 53 }, (_, w) => [
    (w * width) / 52,
    height * (1 - projectedReach(w * 7, days, half)),
  ]);
  const peak = points[weeks][0];
  return (
    <div className="pvCurve">
      <svg
        viewBox="0 -5 320 72"
        role="img"
        aria-label={
          "Expected reach peaks after " +
          weeks +
          " weeks. " +
          Math.round(100 * projectedReach(364, days, half)) +
          "% of peak remains at week 52."
        }
      >
        <path
          d="M0 16H320 M0 32H320 M0 48H320 M0 64H320 M80 0V64 M160 0V64 M240 0V64"
          stroke="var(--line)"
          opacity=".65"
        />
        <polygon
          points={"0,64 " + points.join(" ") + " 320,64"}
          fill="var(--teal)"
          fillOpacity=".08"
        />
        <path
          d={"M" + peak + " 0V64"}
          stroke="var(--muted)"
          strokeDasharray="3 3"
        />
        <polyline
          points={points.slice(0, weeks + 1).join(" ")}
          fill="none"
          stroke="var(--gold)"
          strokeWidth="2"
        />
        <polyline
          points={points.slice(weeks).join(" ")}
          fill="none"
          stroke="var(--teal)"
          strokeWidth="2"
        />
        <circle cx={peak} cy="0" r="4" fill="var(--gold)" stroke="var(--bg)" />
      </svg>
      <div className="pvRow">
        <small className="amber">Peak · week {weeks}</small>
        <small>
          {Math.round(100 * projectedReach(364, days, half))}% of peak at week
          52
        </small>
      </div>
    </div>
  );
}
function Choices({
  name,
  options,
  value,
  change,
}: {
  name: string;
  options: [number, string][];
  value: number;
  change: (n: number) => void;
}) {
  return (
    <fieldset className="pvChoices">
      <legend>{name}</legend>
      <div>
        {options.map(([id, label]) => (
          <label key={id}>
            <input
              type="radio"
              name={name}
              checked={value === id}
              onChange={() => change(id)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
function Planner({
  initial,
  close,
  launched,
}: {
  initial: Plan;
  close: () => void;
  launched: () => void;
}) {
  const g = useGame();
  const [draft, set] = useState(initial),
    [auto, setAuto] = useState(initial.cap === 0),
    [start, setStart] = useState(0);
  const x = initiative[draft.key];
  const p = { ...draft, start: Math.max(g.day + 1, start) };
  const quote = quotePlan(g, {
    ...p,
    cap: auto ? Number.MAX_SAFE_INTEGER : p.cap,
  });
  if (auto) p.cap = Math.ceil(quote.demand * 1.2) * quote.unit;
  const q = quote,
    lines = Object.keys(x.targets).map(Number);
  const update = (patch: Partial<Plan>) => set({ ...p, ...patch });
  const option = (
    label: string,
    value: number,
    choices: [number, string][],
    change: (n: number) => void,
  ) => (
    <label>
      {label}
      <select value={value} onChange={(e) => change(Number(e.target.value))}>
        {choices.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const forecastDays = Math.min(365, 1 + g.p.years * 365 - p.start);
  const canWait = q.recovered + p.weeks * 7 - 1 <= g.p.years * 365;
  const costs = q.setup + q.daily * p.weeks * 7 + p.cap;
  const overlap = currentRuns(g).some(
    (r) =>
      overlaps(r, p) &&
      Object.keys(x.targets).some((l) =>
        initiative[r.key].targets[+l]?.some((k) => x.targets[+l].includes(k)),
      ),
  );
  const timing = [0, 2, 4, 8, 12, 16, 26, 39, 52].map(
    (w) =>
      [w ? g.day + 1 + w * 7 : 0, w ? "In " + w + " weeks" : "Next day"] as [
        number,
        string,
      ],
  );
  const seasons = ["Spring", "Summer", "Autumn", "Winter"];
  for (const [i, d] of [60, 152, 244, 335].entries()) {
    const when = 365 * g.period + d;
    timing.push([
      when <= g.day ? when + 365 : when,
      "Next " + seasons[i].toLowerCase(),
    ]);
  }
  return (
    <div className="pvPlan">
      <section className="box">
        <div className="pvRow">
          <small>
            {types[x.type]} ·{" "}
            {x.id === "week" ? "Public event" : "New campaign"}
          </small>
          <button aria-label="Close planner" onClick={close}>
            <X size={18} />
          </button>
        </div>
        <label>
          Initiative
          <select
            value={p.key}
            onChange={(e) => {
              const next = defaultPlan(g, e.target.value),
                same = initiative[next.key].targets[p.line];
              set({
                ...next,
                area: p.area,
                budget: p.budget,
                weeks: p.weeks,
                ...(same
                  ? {
                      source: p.source,
                      line: p.line,
                      segment: initiative[next.key].segment ?? p.segment,
                    }
                  : {}),
              });
              setAuto(true);
            }}
          >
            {initiatives.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        <p>{x.info}</p>
        <div className="pvFields">
          {option(
            "Product",
            p.line,
            [
              ...(lines.length > 1
                ? [[-1, "All eligible products"] as [number, string]]
                : []),
              ...lines.map((l) => [l, world.lines[l]] as [number, string]),
            ],
            (line) => update({ line, segment: x.segment ?? -1, source: -1 }),
          )}
          {option(
            x.type === 0 ? "Portfolio for costs and savings" : "Portfolio",
            p.source,
            [
              [-1, "All books"],
              [0, "Own book"],
              ...world.partners.flatMap((v, i) =>
                x.targets[v.line] && (p.line < 0 || p.line === v.line)
                  ? [[i + 1, v.name] as [number, string]]
                  : [],
              ),
            ],
            (source) => update({ source }),
          )}
          {option(
            "Geography",
            p.area,
            [
              [-1, "National"],
              ...world.cities.map((c, i) => [i, c.name] as [number, string]),
            ],
            (area) => update({ area }),
          )}
          {p.line >= 0 &&
            option(
              "Object type",
              p.segment,
              x.segment === undefined
                ? [
                    [-1, "All types"],
                    ...segments[p.line].map(
                      (s, i) => [i, s] as [number, string],
                    ),
                  ]
                : [[x.segment, segments[p.line][x.segment]]],
              (segment) => update({ segment }),
            )}
          <Choices
            name="Duration"
            value={p.weeks}
            options={durations.map((w) => [w, w + " weeks"])}
            change={(weeks) => update({ weeks })}
          />
          <Choices
            name="Budget"
            value={p.budget}
            options={budgets.map((b, i) => [i, b])}
            change={(budget) => update({ budget })}
          />
          <label>
            Start
            <select
              value={start > g.day ? start : 0}
              onChange={(e) => setStart(+e.target.value)}
            >
              {start > g.day && !timing.some(([d]) => d === start) && (
                <option value={start}>{date(start - 1)}</option>
              )}
              {timing.map(([d, label], i) => (
                <option key={i} value={d}>
                  {label} · {date(d ? d - 1 : g.day)}
                </option>
              ))}
            </select>
          </label>
          {x.unit > 0 && (
            <label>
              Subsidy limit (€)
              <input
                type="number"
                min={0}
                step="1"
                value={p.cap}
                onChange={(e) => {
                  setAuto(false);
                  update({ cap: Math.max(0, Math.round(+e.target.value)) });
                }}
              />
            </label>
          )}
        </div>
        <p>
          <CalendarDays size={14} /> {date(p.start - 1)} – {date(endDay(p) - 1)}{" "}
          · {capacity(g)} slots available in total
        </p>
        <p className="pvNote">
          Preparation is charged on the first day. Distribution and grants
          accrue daily. Scheduled campaigns recheck eligibility, costs and
          available cash at launch.
        </p>
      </section>
      <section className="box pvQuote">
        <div className="pvRow">
          <small>Forecast</small>
          <Category type={x.type} />
        </div>
        <h2>{target(x, p.line)}</h2>
        <div className="pvFinancial">
          <Stat name="Estimated cost" value={money(q.total)} />
          <Stat
            name={"Savings · " + Math.max(forecastDays, 0) + " days"}
            value={money(q.saved)}
          />
          <Stat
            name="Net claims benefit"
            value={money(q.saved - q.total)}
            color={tone(q.saved - q.total)}
          />
        </div>
        <div className="pvRow pvAudience">
          {x.type === 0 && (
            <span>
              <Users size={15} />
              {number(q.count)} residents in scope
            </span>
          )}
          <span>
            <ShieldCheck size={15} />
            {number(q.policies)} eligible policies
          </span>
        </div>
        {x.type === 0 && (
          <p className="pvNote">
            Public ads reach residents even before product launch. Costs depend
            on population. Savings count only your selected portfolio.
          </p>
        )}
        <b className="pvImpact">
          {effects(x, q.peak, x.rep * q.peak * Math.min(1, q.count / 1000))}
        </b>
        <p>
          Peak estimate · {q.half.toFixed(1)} week half-life · response ±
          {bonus(g, "forecast") ? 10 : 20}%
        </p>
        {q.peak > 0 && forecastDays >= 364 && (
          <BenefitCurve weeks={p.weeks} half={q.half} />
        )}
        {q.repeated > 0 && (
          <div className="pvFatigue" role="status">
            <strong>
              Audience fatigue · {reachPercent(q.fatigue)} of normal reach
            </strong>
            <p>
              {number(q.repeated)} of {number(q.count)}{" "}
              {x.type === 0 ? "residents" : "policies"} overlap with earlier
              runs. An immediate repeat retains 25% of normal reach for that
              group. Penalties stack and fade daily over 52 weeks. Setup and
              distribution still cost the same.
            </p>
            {canWait ? (
              <button
                type="button"
                className="secondary small"
                onClick={() => setStart(q.recovered)}
              >
                Preview full reach · {date(q.recovered - 1)}
              </button>
            ) : (
              <p>
                There isn’t enough time for a full recovery and a run of this
                length. Try another audience.
              </p>
            )}
          </div>
        )}
        {overlap && (
          <p className="amber">
            Overlapping benefits may lower incremental savings. Frequency and
            severity reductions are capped at 40% and 35%.
          </p>
        )}
        <dl>
          <dt>Modelled annual losses in scope</dt>
          <dd>{money(q.annualLoss)}</dd>
          <dt>Preparation</dt>
          <dd>{money(q.setup)}</dd>
          <dt>
            {x.type === 0 ? "Public ads per week" : "Distribution per week"}
          </dt>
          <dd>{money(q.daily * 7)}</dd>
          {q.unit > 0 && (
            <>
              <dt>Expected grants</dt>
              <dd>
                {number(q.participants)} × {money(q.unit)}
              </dd>
              <dt>Participation</dt>
              <dd>
                {q.count ? ((100 * q.participants) / q.count).toFixed(1) : 0}%
              </dd>
              <dt>Maximum total</dt>
              <dd>{money(costs)}</dd>
            </>
          )}
        </dl>
        <p className="pvNote">
          {x.type === 0 &&
            "The same protection applies to rival customers, uninsured residents and new customers while the effect lasts. See Country → Map key for population estimates. "}
          Assumes today’s book stays insured. Includes current overlapping
          campaigns. Excludes future shocks and the value of reputation,
          acquisition and retention.
        </p>
      </section>
      <div className="pvLaunch">
        {q.error ? (
          <p className="amber" role="status">
            {q.error}
          </p>
        ) : costs > g.cash ? (
          <p className="amber">Maximum spending exceeds available cash.</p>
        ) : (
          <p>
            Estimated cost <strong>{money(q.total)}</strong> · Net{" "}
            <strong className={tone(q.saved - q.total)}>
              {money(q.saved - q.total)}
            </strong>
          </p>
        )}
        <div className="actions">
          <button
            className="primary"
            disabled={!!q.error || !!g.ending}
            onClick={() => {
              dispatch({ kind: "prevent", plan: p });
              launched();
            }}
          >
            {p.start === g.day + 1 ? "Launch campaign" : "Schedule campaign"}{" "}
            <ArrowRight size={16} />
          </button>
          <button className="secondary" onClick={close}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
export function Prevention() {
  const g = useGame(),
    [tab, setTab] = useState("Overview"),
    [draft, setDraft] = useState(preventionDraft);
  const [line, setLine] = useState(-1),
    [type, setType] = useState(-1),
    [search, setSearch] = useState("");
  const all = [...g.prevention].reverse(),
    active = all.filter((r) => !r.finished && r.launched);
  const scheduled = all
    .filter((r) => !r.finished && !r.launched)
    .sort((a, b) => a.start - b.start);
  const fading = currentRuns(g).filter((r) => r.finished);
  const spent = items.reduce((s, k) => s + (g.y.items[k] ?? 0), 0),
    saved = all.reduce((s, r) => s + (r.annual[g.period] ?? 0), 0);
  const select = (name: string) => {
    setDraft(undefined);
    setTab(name);
    document.querySelector(".page")?.scrollTo?.(0, 0);
  };
  const [returnTop, setReturnTop] = useState(0);
  const edit = (plan: Plan) => {
    setReturnTop(document.querySelector(".page")?.scrollTop ?? 0);
    setDraft(plan);
    document.querySelector(".page")?.scrollTo?.(0, 0);
  };
  const section = (title: string, runs: Run[], history = false) =>
    runs.length > 0 && (
      <section>
        <h3>
          {title} · {runs.length}
        </h3>
        <div className="pvGrid">
          {runs.map((r) => (
            <RunCard r={r} key={r.id} edit={edit} history={history} />
          ))}
        </div>
      </section>
    );
  const suggestions = tab === "Recommendations" ? recommendations(g) : [];
  const filtered = initiatives.filter(
    (x) =>
      (line === -1 ||
        (line === -2
          ? Object.keys(x.targets).length > 1
          : !!x.targets[line])) &&
      (type < 0 || x.type === type) &&
      [x.name, x.info, ...Object.keys(x.targets).map((l) => target(x, +l))]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <div className="pv">
      <div className="pvRow">
        <div className="viewSwitch pvTabs" role="group" aria-label="Campaign view">
          {["Overview", "Catalogue", "Recommendations", "History"].map((t) => (
            <button
              key={t}
              aria-pressed={!draft && t === tab}
              onClick={() => select(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {!draft && tab !== "Catalogue" && (
          <button className="primary" onClick={() => select("Catalogue")}>
            <Plus size={16} />
            New campaign
          </button>
        )}
      </div>
      {draft ? (
        <Planner
          initial={draft}
          close={() => {
            setDraft(undefined);
            window.requestAnimationFrame?.(() =>
              document.querySelector(".page")?.scrollTo?.(0, returnTop),
            );
          }}
          launched={() => select("Overview")}
        />
      ) : tab === "Overview" ? (
        <>
          <div className="box pvStats pvOverview">
            <Stat
              icon={Radio}
              name="Active / slots"
              value={active.length + " / " + capacity(g)}
            >
              <span className="pvSlots" aria-hidden="true">
                {Array.from({ length: capacity(g) }, (_, i) => (
                  <i key={i} className={i < active.length ? "used" : ""} />
                ))}
              </span>
            </Stat>
            <Stat icon={Timer} name="Fading" value={String(fading.length)} />
            <Stat icon={Wallet} name="Spent YTD" value={money(spent)} />
            <Stat
              icon={PiggyBank}
              name="Est. savings YTD"
              value={money(saved)}
            />
            <Stat
              icon={TrendingUp}
              name="Est. net YTD"
              value={money(saved - spent)}
              color={tone(saved - spent)}
            />
          </div>
          {!active.length && !scheduled.length && (
            <section className="box pvStart">
              <div className="pvIntro">
                <Megaphone size={30} />
                <div>
                  <h2>Plan a prevention campaign</h2>
                  <p>
                    Start with public awareness ads, even before selling your
                    first policy. Explore the catalogue for targeted campaigns
                    for your customers and partner portfolios.
                  </p>
                </div>
                <button
                  className="secondary"
                  onClick={() => select("Catalogue")}
                >
                  Browse {initiatives.length} initiatives{" "}
                  <ArrowRight size={15} />
                </button>
              </div>
              <div className="pvStarters">
                {["road", "lose", "prepared"].map((key) => {
                  const x = initiative[key],
                    plan = defaultPlan(g, key);
                  const Product = productIcons[plan.line];
                  return (
                    <button key={key} onClick={() => edit(plan)}>
                      <Product size={20} />
                      <span>
                        {target(x, plan.line)}
                        <strong>{x.name}</strong>
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          {section("Active", active)}
          {section("Scheduled", scheduled)}
          {section("Residual benefits", fading)}
          <p>
            <Clock3 size={15} /> Residual benefits halve over time and use no
            slots. Two analysts and 25,000 policies add a slot. Marketing
            automation adds another.
          </p>
        </>
      ) : tab === "Catalogue" ? (
        <>
          <div className="actions pvFilters">
            <label>
              <Search size={16} />
              <input
                aria-label="Search campaigns"
                value={search}
                placeholder="Search initiatives or perils"
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter product"
              value={line}
              onChange={(e) => setLine(+e.target.value)}
            >
              <option value={-1}>All products</option>
              <option value={-2}>Cross-product</option>
              {world.lines.map((l, i) => (
                <option key={i} value={i}>
                  {l}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter type"
              value={type}
              onChange={(e) => setType(+e.target.value)}
            >
              <option value={-1}>All types</option>
              {types.map((t, i) => (
                <option key={i} value={i}>
                  {t}
                </option>
              ))}
            </select>
            <small>
              {filtered.length} initiatives · Standard budget at 8 weeks
            </small>
          </div>
          <div className="pvGrid">
            {filtered.map((x) => (
              <CampaignOption key={x.id} x={x} line={line} edit={edit} />
            ))}
            {!filtered.length && (
              <div className="box pvEmpty">
                <Search size={26} />
                <h2>No matching initiatives</h2>
                <p>Try a different product, campaign type or search term.</p>
                <button
                  className="secondary"
                  onClick={() => {
                    setLine(-1);
                    setType(-1);
                    setSearch("");
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        </>
      ) : tab === "Recommendations" ? (
        <>
          {!!suggestions.length && <h3>Analyst recommendations</h3>}
          {!suggestions.length && (
            <div className="box pvEmpty">
              <ChartNoAxesCombined size={30} />
              <h2>Analyst recommendations</h2>
              <p>
                {dataDown(g)
                  ? "Reports are paused during the data outage."
                  : !g.teams[3].count
                    ? "Hire an analyst to identify opportunities across products and partner books."
                    : "No significant signals yet. Analysts monitor claim frequency, average amounts and market trends."}
              </p>
              <button
                className="secondary"
                onClick={() =>
                  go(
                    dataDown(g) || g.teams[3].count
                      ? Screen.DataRoom
                      : Screen.Workforce,
                  )
                }
              >
                {dataDown(g) || g.teams[3].count ? "Data room" : "Workforce"}
              </button>
            </div>
          )}
          <div className="pvGrid">
            {suggestions.map(({ reason, plan, net }, i) => (
              <article className="box" key={i}>
                <small className="amber">{reason}</small>
                <h2>{initiative[plan.key].name}</h2>
                <p>{target(initiative[plan.key], plan.line)}</p>
                <p>{audience(plan)}</p>
                <p className={net > 0 ? "pvImpact" : "amber"}>
                  {money(net)} estimated net claims benefit
                  {net <= 0 &&
                    " · Consider a narrower audience or lower budget"}
                </p>
                <button className="secondary" onClick={() => edit(plan)}>
                  Create campaign <ArrowRight size={14} />
                </button>
              </article>
            ))}
          </div>
        </>
      ) : (
        section(
          "History",
          all.filter((r) => r.finished),
          true,
        ) || (
          <div className="box pvEmpty">
            <History size={30} />
            <h2>No past campaigns</h2>
            <p>
              Completed and cancelled campaigns will appear here. Review
              spending and estimated savings before planning a follow-up.
            </p>
            <button className="secondary" onClick={() => select("Catalogue")}>
              Browse initiatives <ArrowRight size={15} />
            </button>
          </div>
        )
      )}
    </div>
  );
}
