import { PartnerLogo } from "../../components/Carrier";
import { useState } from "react";
import { ShieldCheck, Users, ArrowRight, CalendarDays, X } from "lucide-react";
import { useGame, dispatch } from "../../stores/game";
import { campaignBenefit } from "../../lib/campaignBenefit";
import { money, date, grouped, decimal } from "../../lib/format";
import { world } from "../../engine/model";
import { segments } from "../../engine/risk";
import { bonus } from "../../engine/systems";
import {
  initiative,
  initiatives,
  types,
  durations,
  budgets,
} from "../../engine/initiatives";
import {
  capacity,
  defaultPlan,
  quotePlan,
  currentRuns,
  endDay,
  overlaps,
  type Plan,
} from "../../engine/prevention";
import { Category } from "./Category";
import { target, effects, reachPercent } from "./labels";
import { Stat } from "./Stat";
import { BenefitCurve } from "./BenefitCurve";
import { translator } from "../../lib/i18n";

const tr = translator("prevention");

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
      <legend>{tr(name)}</legend>
      <div>
        {options.map(([id, label]) => (
          <label key={id}>
            <input
              type="radio"
              name={name}
              checked={value === id}
              onChange={() => change(id)}
            />
            {tr(label)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function Planner({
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
    benefit = campaignBenefit(q.saved - q.total),
    lines = Object.keys(x.targets).map(Number);
  const update = (patch: Partial<Plan>) => set({ ...p, ...patch });
  const option = (
    label: string,
    value: number,
    choices: [number, string][],
    change: (n: number) => void,
    partner?: string,
  ) => (
    <label>
      <span>
        {partner && <PartnerLogo name={partner} size={18} />}
        {tr(label)}
      </span>
      <select value={value} onChange={(e) => change(Number(e.target.value))}>
        {choices.map(([id, text]) => (
          <option key={id} value={id}>
            {tr(text)}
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
      [w ? g.day + 1 + w * 7 : 0, w ? tr("In {0} weeks", w) : "Next day"] as [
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
            {tr(types[x.type])} ·{" "}
            {tr(x.id === "week" ? "Public event" : "New campaign")}
          </small>
          <button aria-label={tr("Close planner")} onClick={close}>
            <X size={18} />
          </button>
        </div>
        <label>
          {tr("Initiative")}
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
                {tr(i.name)}
              </option>
            ))}
          </select>
        </label>
        <p>{tr(x.info)}</p>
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
            world.partners[p.source - 1]?.name,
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
            options={durations.map((w) => [w, tr("{0} weeks", w)])}
            change={(weeks) => update({ weeks })}
          />
          <Choices
            name="Budget"
            value={p.budget}
            options={budgets.map((b, i) => [i, b])}
            change={(budget) => update({ budget })}
          />
          <label>
            {tr("Start")}
            <select
              value={start > g.day ? start : 0}
              onChange={(e) => setStart(+e.target.value)}
            >
              {start > g.day && !timing.some(([d]) => d === start) && (
                <option value={start}>{date(start - 1)}</option>
              )}
              {timing.map(([d, label], i) => (
                <option key={i} value={d}>
                  {tr(label)} · {date(d ? d - 1 : g.day)}
                </option>
              ))}
            </select>
          </label>
          {x.unit > 0 && (
            <label>
              {tr("Subsidy limit (€)")}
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
          · {capacity(g)} {tr("slots available in total")}
        </p>
        <p className="pvNote">
          {tr(
            "Preparation is charged on the first day. Distribution and grants accrue daily. Scheduled campaigns recheck eligibility, costs and available cash at launch.",
          )}
        </p>
      </section>
      <section className="box pvQuote">
        <div className="pvRow">
          <small>{tr("Forecast")}</small>
          <Category type={x.type} />
        </div>
        <h2>{target(x, p.line)}</h2>
        <div className="pvFinancial">
          <Stat name="Estimated cost" value={money(q.total)} />
          <Stat
            name="Forecast period"
            value={tr("{0} days", Math.max(forecastDays, 0))}
          />
          <Stat
            name="Net claims benefit"
            value={benefit.label}
            color={benefit.color}
          />
        </div>
        <div className="pvRow pvAudience">
          {x.type === 0 && (
            <span>
              <Users size={15} />
              {grouped(q.count)} {tr("residents in scope")}
            </span>
          )}
          <span>
            <ShieldCheck size={15} />
            {grouped(q.policies)} {tr("eligible policies")}
          </span>
        </div>
        {x.type === 0 && (
          <p className="pvNote">
            {tr(
              "Public ads reach residents even before product launch. Costs depend on population. Savings count only your selected portfolio.",
            )}
          </p>
        )}
        <b className="pvImpact">
          {effects(x, q.peak, x.rep * q.peak * Math.min(1, q.count / 1000))}
        </b>
        <p>
          {tr("Peak estimate ·")} {decimal(q.half, 1)}{" "}
          {tr("week half-life · response ±")}
          {bonus(g, "forecast") ? 10 : 20}%
        </p>
        {q.peak > 0 && forecastDays >= 364 && (
          <BenefitCurve weeks={p.weeks} half={q.half} />
        )}
        {q.repeated > 0 && (
          <div className="pvFatigue" role="status">
            <strong>
              {tr("Audience fatigue ·")} {reachPercent(q.fatigue)}{" "}
              {tr("of normal reach")}
            </strong>
            <p>
              {grouped(q.repeated)} {tr("of")} {grouped(q.count)}{" "}
              {tr(x.type === 0 ? "residents" : "policies")}{" "}
              {tr(
                "overlap with earlier runs. An immediate repeat retains 25% of normal reach for that group. Penalties stack and fade daily over 52 weeks. Setup and distribution still cost the same.",
              )}
            </p>
            {canWait ? (
              <button
                type="button"
                className="secondary small"
                onClick={() => setStart(q.recovered)}
              >
                {tr("Preview full reach ·")} {date(q.recovered - 1)}
              </button>
            ) : (
              <p>
                {tr(
                  "There isn’t enough time for a full recovery and a run of this length. Try another audience.",
                )}
              </p>
            )}
          </div>
        )}
        {overlap && (
          <p className="amber">
            {tr(
              "Overlapping benefits may lower incremental savings. Frequency and severity reductions are capped at 40% and 35%.",
            )}
          </p>
        )}
        <dl>
          <dt>{tr("Modelled annual losses in scope")}</dt>
          <dd>{money(q.annualLoss)}</dd>
          <dt>{tr("Preparation")}</dt>
          <dd>{money(q.setup)}</dd>
          <dt>
            {tr(x.type === 0 ? "Public ads per week" : "Distribution per week")}
          </dt>
          <dd>{money(q.daily * 7)}</dd>
          {q.unit > 0 && (
            <>
              <dt>{tr("Expected grants")}</dt>
              <dd>
                {grouped(q.participants)} × {money(q.unit)}
              </dd>
              <dt>{tr("Participation")}</dt>
              <dd>
                {q.count ? decimal((100 * q.participants) / q.count, 1) : 0}%
              </dd>
              <dt>{tr("Maximum total")}</dt>
              <dd>{money(costs)}</dd>
            </>
          )}
        </dl>
        <p className="pvNote">
          {tr(
            x.type === 0 &&
              "The same protection applies to rival customers, uninsured residents and new customers while the effect lasts. See Country → Map key for population estimates. ",
          )}
          {tr(
            "Assumes today’s book stays insured. Includes current overlapping campaigns. Excludes future shocks and the value of reputation, acquisition and retention.",
          )}
        </p>
      </section>
      <div className="pvLaunch">
        {q.error ? (
          <p className="amber" role="status">
            {tr(q.error)}
          </p>
        ) : costs > g.cash ? (
          <p className="amber">
            {tr("Maximum spending exceeds available cash.")}
          </p>
        ) : (
          <p>
            {tr("Estimated cost")} <strong>{money(q.total)}</strong>{" "}
            {tr("· Net")}{" "}
            <strong className={benefit.color}>{benefit.label}</strong>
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
            {tr(
              p.start === g.day + 1 ? "Launch campaign" : "Schedule campaign",
            )}{" "}
            <ArrowRight size={16} />
          </button>
          <button className="secondary" onClick={close}>
            {tr("Cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
