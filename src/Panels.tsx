import { costPressure, overhead, officeBenefits, specialist } from "./engine/growth";
import { acquisitionPreview } from "./engine/review";
import { Acceptance, MarketBrief } from "./Acceptance";
import { Findings } from "./AuditNotice";
import { ImpactReview } from "./ImpactReview";
import { biased, opportunity } from "./engine/underwriting";
import { ProductPerformance } from "./ProductPerformance";
import { lineResults } from "./engine/performance";
import { MarketDesk } from "./MarketDesk";
import { lineMeasures } from "./engine/risk";
import { partnerPolicies } from "./engine/analytics";
import {
  partnerResults,
  resolve,
  commissionOf,
  roleOf,
  serviceTerms,
  type Partner,
  type Services,
} from "./engine/partners";
import { segments } from "./engine/risk";
import {
  efficiency,
  fraudDown,
  fraudLevel,
  performanceOf,
  satisfaction,
  FRAUD,
} from "./engine/systems";
import { salary } from "./engine/markets";
import { useId, useState, type ReactNode } from "react";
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
  CarFront,
  Bike,
  Plane,
  Caravan,
  House,
  Armchair,
  Shield,
  Motorbike,
  Plus,
  Minus,
  ArrowUpRight,
  Info,
} from "lucide-react";
import { useGame, dispatch, city, money, date, pct, go } from "./store";
import {
  type Game,
  type Product,
  world,
  balance,
  clamp,
  standard,
  regionFactor,
  snapRegion,
  REGION_MIN,
  REGION_MAX,
  REGION_STEP,
  market,
  overdueClaims,
  dailyReputationLoss,
  longWaitDays,
  protection,
  skill,
  baseDetection,
  required,
  invested,
} from "./engine/model";

const lineIcons = [
  CarFront,
  Motorbike,
  Bike,
  Plane,
  Caravan,
  House,
  Armchair,
  Shield,
];
const tip = {
  background: "#101827",
  border: "1px solid #536078",
  borderRadius: 6,
  color: "white",
};
function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="box">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
function Toggle({
  title,
  info,
  value,
  set,
}: {
  title: string;
  info?: string;
  value: boolean;
  set: (n: boolean) => void;
}) {
  return (
    <label className="option">
      <span>
        {title}
        {info && <p>{info}</p>}
      </span>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
    </label>
  );
}
function Slider({
  title,
  info,
  min,
  max,
  value,
  set,
  unit = "",
  step = 1,
}: {
  title: string;
  info?: string;
  min: number;
  max: number;
  value: number;
  set: (n: number) => void;
  unit?: string;
  step?: number;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const display = unit === "€" ? money(value) : value + unit;
  return (
    <div className="sliderRow">
      <label htmlFor={id}>{title}</label>
      {info && (
        <button
          className="sliderInfo"
          type="button"
          aria-label={"About " + title}
          aria-expanded={open}
          aria-controls={id + "-help"}
          onClick={() => setOpen(!open)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <Info size={16} />
        </button>
      )}
      {info && (
        <span
          className="sliderHelp"
          id={id + "-help"}
          role="tooltip"
          hidden={!open}
        >
          {info}
        </span>
      )}
      <b>{display}</b>
      <input
        id={id}
        aria-valuetext={display}
        aria-describedby={info ? id + "-help" : undefined}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </div>
  );
}
function Summary({ items }: { items: Record<string, string | number> }) {
  return (
    <section className="summaries">
      {Object.entries(items).map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </section>
  );
}
function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="table">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function Editor({ line }: { line: number }) {
  const g = useGame(),
    product = g.products[line],
    avg = market(g, line);
  const specs: Record<string, { min: number; max: number }> = balance.values;
  const { min: minimum, max: maximum } = specs["rate" + line];
  const deductibleMax = specs["excess" + line].max;
  const [x, set] = useState<Product>(() => {
      const initial = product ?? standard(g.p, line);
      return {
        ...initial,
        base: clamp(Math.round(initial.base), minimum, maximum),
        excess: clamp(Math.round(initial.excess), 0, deductibleMax),
        measures: [...(initial.measures ?? [])],
      };
    }),
    [note, notify] = useState("");
  function update(patch: Partial<Product>) {
    set({ ...x, ...patch });
    notify("");
  }
  const validPrice = Number.isFinite(x.base) && x.base >= 1;
  const severity = g.p["sev" + line],
    value = protection(g.p, x.cover, x.excess, severity);
  const forecast = opportunity(g, line, x);
  const atPrice = (price: number) => ({
    price,
    demand: 100 * forecast.demandAt(price),
  });
  const draft = validPrice ? atPrice(x.base) : null;
  // Keep the market benchmark stable and include the exact unsaved quote.
  const prices = new Set(
    Array.from({ length: 41 }, (_, i) => avg * (0.5 + i / 40)),
  );
  if (draft) {
    prices.add(draft.price);
    prices.add(Math.min(avg * 0.5, draft.price * 0.9));
    prices.add(Math.max(avg * 1.5, draft.price * 1.1));
  }
  const curve = [...prices].sort((a, b) => a - b).map(atPrice);
  const ok = validPrice && x.excess >= 0 && x.excess < g.p["sev" + line];
  return (
    <div className="stack">
      <MarketBrief line={line} m={forecast} />
      <div className="box">
        <b>Portfolio outlook</b>
        <p>Annual overhead at current volume {money(overhead(g))}. It scales from 25% to 100% of the local rate as annual premiums reach {money(5e6)}.</p>
        <p>{specialist(g, line) ? "This quote includes focused marketing. " : ""}
          One or two products get the full sales boost, three get half and four or more lose it across all lines.</p>
        {g.period >= 4 && <p className="amber">
          {world.lines[line]} claim costs vs launch · +{costPressure(g,line)}% now
          {g.period + 1 < g.p.years && <> · +{costPressure(g,line,g.period+1)}% next year</>}.
          From year six, claims inflation rises by three points a year up to 30%. Two lines face another 30 points for two years at a time.
        </p>}
      </div>
      <Box
        title={
          world.lines[line] +
          " · " +
          (product ? "Active product" : "New product")
        }
      >
        {product && (
          <p>
            Changes apply to new policies and renewals. Current policies keep
            their agreed terms.
          </p>
        )}
        <Slider
          title="Annual base premium"
          unit="€"
          min={minimum}
          max={maximum}
          info="The yearly starting price for one policy, before customer risk factors and discounts. Higher prices generally attract fewer buyers."
          value={x.base}
          set={(base) => update({ base })}
        />
        <Slider
          title="Cover"
          info="The share of an eligible loss your company covers before the deductible. At 80% cover, a €500 loss starts with a €400 payout."
          min={10}
          max={100}
          unit="%"
          value={Math.round(x.cover * 100)}
          set={(n) => update({ cover: n / 100 })}
        />
        <Slider
          title="Deductible"
          unit="€"
          min={0}
          max={deductibleMax}
          info="The amount the customer pays toward each covered claim. A €100 deductible reduces a €400 covered amount to a €300 payout."
          value={x.excess}
          set={(excess) => update({ excess })}
        />
        <p className={value < 0.15 ? "amber" : ""}>
          {value < 0.15 ? "Low protection · " : ""}On a {money(severity)} loss,
          this policy pays {money(Math.max(0, severity * x.cover - x.excess))}.
          Across all loss sizes, it pays about {pct(value * 100)} of full cover
          on average.
        </p>
        <div className="options">
          <Toggle
            title="Bundle discount"
            info={"Customers with four or more products pay " + pct(g.p.bundle * 100) + " less."}
            value={x.bundle}
            set={(v) => update({ bundle: v })}
          />
        </div>
        <details
          className="regionPrices"
          open={!!x.regions?.some((v) => v !== 1)}
        >
          <summary>
            Regional prices ·{" "}
            {x.regions?.filter((v) => v !== 1).length || "none"} adjusted
          </summary>
          <p>
            Raise or lower the price in one province. Rivals keep their national
            rates, so demand there follows. The{" "}
            <button type="button" className="link" onClick={() => go(0)}>
              map
            </button>{" "}
            shows local claim costs and how past incidents affect demand for new policies.
          </p>
          {world.cities.map((c, i) => (
            <Slider
              key={c.name}
              title={c.label}
              min={Math.round((REGION_MIN - 1) * 100)}
              max={Math.round((REGION_MAX - 1) * 100)}
              step={Math.round(REGION_STEP * 100)}
              unit="%"
              value={Math.round((regionFactor(x, i) - 1) * 100)}
              set={(n) => {
                const regions = world.cities.map((_, k) => regionFactor(x, k));
                regions[i] = snapRegion(1 + n / 100);
                update({ regions });
              }}
            />
          ))}
        </details>
        {(() => {
          // Risk measures stay hidden until an analyst study finds the cause they address.
          const available = lineMeasures(line).filter(
            (m) => g.unlocked.includes(m.id) || x.measures?.includes(m.id),
          );
          const hidden = lineMeasures(line).length - available.length;
          return (
            <details className="measureToggles" open={available.length > 0}>
              <summary>
                Risk measures · {x.measures?.length ?? 0} active
                {hidden ? " · " + hidden + " undiscovered" : ""}
              </summary>
              <p>
                {available.length
                  ? "Your analysts found these measures. They lower claims but can reduce demand. "
                  : "No risk measures yet. When claims run high, point your analysts at the area in the "}
                {available.length ? "Compare their effect in the " : ""}
                <button type="button" className="link" onClick={() => go(7)}>
                  data room
                </button>
                {available.length ? "." : " and ask them to find out why."}
              </p>
              {available.length > 0 && (
                <div className="options">
                  {available.map((m) => (
                    <Toggle
                      key={m.id}
                      title={m.kind + " · " + m.name}
                      info={m.info + (m.cost ? " " + money(m.cost) + " per policy a year." : "")}
                      value={!!x.measures?.includes(m.id)}
                      set={(v) =>
                        update({
                          measures: v
                            ? [...(x.measures ?? []), m.id]
                            : (x.measures ?? []).filter((id) => id !== m.id),
                        })
                      }
                    />
                  ))}
                </div>
              )}
            </details>
          );
        })()}
        <p>
          Final prices reflect location, age, object value and claims history. A
          clean record saves {pct(g.p.noClaim * 100)}.
        </p>
        {!ok && (
          <p className="bad">
            Choose a positive premium and a deductible below {money(severity)}.
          </p>
        )}
        <div className="actions">
          <button
            className="primary"
            disabled={!ok}
            onClick={() => {
              dispatch({ kind: "product", line, value: x });
              notify(product ? "Changes saved" : "Product launched");
            }}
          >
            {product ? "Save pricing" : "Launch product"}
            <ArrowUpRight size={16} />
          </button>
          {product && (
            <button
              className="danger"
              onClick={() => {
                dispatch({ kind: "product", line, value: null });
                notify("Product retired");
              }}
            >
              Retire · −{g.p.retire} reputation
            </button>
          )}
          {note && <span className="good">{note}</span>}
        </div>
      </Box>
      <Box title="Demand curve">
        <div className="chart">
          <ResponsiveContainer>
            <AreaChart
              data={curve}
              margin={{ top: 8, right: 18, bottom: 0, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="#35435a" />
              <XAxis
                type="number"
                domain={["dataMin", "dataMax"]}
                dataKey="price"
                tickFormatter={(price) => money(price)}
              />
              <YAxis width={47} unit="%" domain={[0, 100]} />
              <Tooltip
                contentStyle={tip}
                labelFormatter={(v) => money(Number(v))}
                formatter={(v) => [pct(Number(v)), "Demand"]}
              />
              <Area
                type="monotone"
                dataKey="demand"
                stroke="#3fc1a5"
                fill="#3fc1a529"
                strokeWidth={2}
                isAnimationActive={false}
                unit="%"
              />
              <ReferenceLine x={avg} stroke="#d4ddea" strokeDasharray="4 4" />
              {draft && (
                <ReferenceLine
                  x={draft.price}
                  stroke="#f2b33d"
                  strokeWidth={2}
                />
              )}
              {draft && (
                <ReferenceDot
                  className="draft-demand"
                  x={draft.price}
                  y={draft.demand}
                  r={6}
                  fill="#f2b33d"
                  stroke="#121826"
                  strokeWidth={2}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="actions">
          <strong className="amber" aria-live="polite">
            {draft ? (
              <>
                Your price {money(draft.price)} · Estimated demand{" "}
                {pct(draft.demand)}
              </>
            ) : (
              "Enter a valid premium to preview demand"
            )}
          </strong>
          <span>Market average {money(avg)}</span>
        </div>
        {draft && (
          <p aria-live="polite">
            Projected annual direct premium{" "}
            <strong>{money(forecast.expectedPremium, true)}</strong>
            {forecast.renewalRate !== null && (
              <> · Expected renewals <strong>{pct(100 * forecast.renewalRate)}</strong></>
            )}
          </p>
        )}
        <p className={draft && draft.price >= avg * 1.5 ? "bad" : ""}>
          Reputation matters within 10% of market. At 50% above market or more,
          customers choose a rival at purchase or renewal. Regional prices,
          surcharges and bundle discounts count toward that threshold.
        </p>
        <p>
          At current rates, expect about{" "}
          <strong>{Math.round(forecast.expectedPolicies).toLocaleString("en-GB")}</strong>{" "}
          policies from {Math.round(forecast.expectedQuotes).toLocaleString("en-GB")} direct
          quotes over a year, including renewals. Regional prices are included.{" "}
          Veritas {money(g.rivals[0][line])} · Harbour Mutual{" "}
          {money(g.rivals[1][line])}
        </p>
      </Box>
    </div>
  );
}
export function Products() {
  const g = useGame(),
    [line, pick] = useState(0),
    [performance, view] = useState(false);
  const rows = lineResults(g);
  return (
    <>
      <div className="actions productViews">
        <button
          className={performance ? "secondary" : "primary"}
          aria-pressed={!performance}
          onClick={() => view(false)}
        >
          Pricing
        </button>
        <button
          className={performance ? "primary" : "secondary"}
          aria-pressed={performance}
          onClick={() => view(true)}
        >
          Performance & loyalty
        </button>
      </div>
      {performance && <ProductPerformance line={line} pick={pick} />}
      <div hidden={performance}>
        <div className="split narrow">
          <section className="box list">
            <h3>Product lines</h3>
            {world.lines.map((l, i) => {
              const Icon = lineIcons[i],
                x = g.products[i];
              return (
                <button
                  key={l}
                  className={line === i ? "active" : ""}
                  onClick={() => pick(i)}
                >
                  <Icon size={18} />
                  <span>
                    {l}
                    {x && (
                      <p className="lineStats">
                        {rows[i].active.toLocaleString()} active ·{" "}
                        {rows[i].combined === null
                          ? "No premium yet"
                          : pct(rows[i].combined!) + " combined"}
                      </p>
                    )}
                  </span>
                  {x ? <b>{money(x.base)}</b> : <Plus size={15} />}
                </button>
              );
            })}
          </section>
          <Editor line={line} key={line} />
        </div>
      </div>
    </>
  );
}
function rule(key: string, value: number) {
  dispatch({ kind: "rule", key, value });
}
export function Underwriting() {
  const g = useGame(),
    r = g.rules;
  const option = ([key, title, info]: string[]) => (
    <Toggle
      key={key}
      title={title}
      info={info}
      value={!!r[key]}
      set={(n) => rule(key, +n)}
    />
  );
  return (
    <>
      <Summary
        items={{
          Complaints: g.complaints,
          "Regulator action": world.steps[g.step],
          "Active violations":
            world.illegal.filter(([k]) => r[k]).length + Number(biased(r)),
        }}
      />
      <Box title="Regulator audits">
        <p>
          Low ethics, complaints and close scrutiny raise the chance of an audit.
          The first finding brings a warning. A second finding on new records
          ends your licence.
        </p>
        {g.audit.reports.some((r) => r.outcome === "Warning") && !g.ending && (
          <p className="bad">Formal warning on file · Correct any ongoing violations before resuming.</p>
        )}
        {[...g.audit.reports].reverse().map((report) => (
          <details key={report.day}>
            <summary>{date(report.day)} · {report.outcome} · {report.complaints} total complaints</summary>
            <Findings report={report} />
          </details>
        ))}
      </Box>
      <Acceptance />
      <div className="split">
        <div className="stack">
          <Box title="Discriminatory exclusions · Evil">
            <p className="bad">
              Blanket age and province bans are illegal in Valdoria. Each biased
              refusal generates a complaint and harms reputation. The regulator
              can suspend your licence.
            </p>
            <p>
              {g.desk.biased.toLocaleString()} policies refused by these bans
            </p>
            <Slider
              title="Minimum age"
              min={18}
              max={r.max}
              value={r.min}
              set={(n) => rule("min", n)}
            />
            <Slider
              title="Maximum age"
              min={r.min}
              max={90}
              value={r.max}
              set={(n) => rule("max", n)}
            />
            <p>Refuse all postcodes in selected provinces</p>
            {world.cities.map((c, i) => option(["block" + i, c.label]))}
          </Box>
          <Box title="Customer treatment">{world.traits.map(option)}</Box>
        </div>
        <Box title="Illegal practices">
          <p className="bad">
            Warning · These practices can lead to fines, suspension or permanent
            licence revocation.
          </p>
          {world.illegal.map(option)}
          <p>
            Complaints, whistleblowers and media attention raise scrutiny.
            Compliance staff reduce the risk.
          </p>
          {g.suspended > g.day && (
            <p>New sales suspended until {date(g.suspended)}.</p>
          )}
        </Box>
      </div>
    </>
  );
}
export function Claims() {
  const g = useGame(),
    [view, set] = useState<"queue" | "partners" | "history">("queue"),
    history = view === "history",
    items = history ? g.recent : view === "partners" ? g.partnerQueue : g.queue;
  const rate = baseDetection(g);
  const overdue = overdueClaims(g);
  const longWaits = overdueClaims(g, longWaitDays);
  return (
    <>
      <Summary
        items={{
          "Pending claims": g.queue.length,
          "Overdue claims": overdue,
          ...(g.active.some((e) => e.reinforced) && {
            "Extra cases per day": g.active.filter((e) => e.reinforced).length * g.p.capacity,
          }),
          "With partners": g.partnerQueue.length,
          "Claims paid YTD": money(g.y.claims),
          "Base detection": pct(rate * 100),
          "Fraud reputation":
            g.easy >= g.p.easyMonths ? "Easy target" : "Standard",
        }}
      />
      <div className="split">
        <Box title="Fraud system">
          <p className={fraudDown(g) ? "bad" : ""}>
            {fraudDown(g)
              ? "The fraud system is down. Claims are paid without a check until it is back."
              : "Automatic checks add " +
                Math.round(100 * g.p.system * fraudLevel(g)) +
                " points to fraud detection." +
                (performanceOf(g, FRAUD) < 1
                  ? " The system is overloaded and skips part of its checks."
                  : "")}
          </p>
          <button className="secondary" onClick={() => go(8)}>
            Improve in research & development <ArrowUpRight size={14} />
          </button>
        </Box>
        <Box title="Review policy">
          <Slider
            title="Strictness"
            min={0}
            max={100}
            value={g.rules.strict}
            set={(n) => rule("strict", n)}
          />
          <p>
            Stricter screening catches more fraud and flags more honest
            customers.
          </p>
        </Box>
      </div>
      <ImpactReview />
      <Box title="Claims desk">
        {view === "queue" && (
          <>
            <p className={overdue ? "amber" : ""}>
              After {g.p.late} days, each open claim costs {money(g.p.lateCaseCost)} per day in follow-up work.
              {overdue > 0 && (
                <> Current cost <strong>{money(overdue * g.p.lateCaseCost)}/day</strong>.</>
              )}
            </p>
            <p className={longWaits ? "bad" : ""}>
              {longWaits
                ? `${longWaits} waiting over ${longWaitDays} days · −${dailyReputationLoss(longWaits).toFixed(3)} reputation per day. Customers comparing similar prices are more likely to leave.`
                : `Claims left open for more than ${longWaitDays} days hurt reputation every day until resolved.`}
            </p>
          </>
        )}
        <div className="actions">
          <button
            className={view === "queue" ? "primary" : "secondary"}
            onClick={() => set("queue")}
          >
            Queue ({g.queue.length})
          </button>
          {(g.partnerQueue.length > 0 || view === "partners") && (
            <button
              className={view === "partners" ? "primary" : "secondary"}
              onClick={() => set("partners")}
            >
              Settled by partners ({g.partnerQueue.length})
            </button>
          )}
          <button
            className={history ? "primary" : "secondary"}
            onClick={() => set("history")}
          >
            Recent decisions
          </button>
          <button className="secondary" onClick={() => go(4)}>
            {g.teams[1].count} {g.teams[1].count === 1 ? "handler" : "handlers"}{" "}
            · Manage
          </button>
        </div>
        {items.length ? (
          <Table
            head={[
              "Claim",
              "Line",
              "Book",
              "Area",
              "Claim amount",
              ...(history ? ["Paid"] : []),
              "Risk",
              "Status",
              history ? "Finding" : "Action",
            ]}
          >
            {items.slice(0, 100).map((q) => (
              <tr key={q.id}>
                <td>
                  #{q.id}
                  <p>{date(q.day - 1)}</p>
                </td>
                <td>{world.lines[q.line]}</td>
                <td>
                  {q.partner === undefined ? "Own" : world.partners[q.partner].name}
                </td>
                <td>{city(q.area)}</td>
                <td>{money(q.amount)}</td>
                {history && (
                  <td>
                    {q.paid == null
                      ? "—"
                      : q.paid.toLocaleString("en-IE", {
                          style: "currency",
                          currency: "EUR",
                        })}
                  </td>
                )}
                <td>{q.score}/100</td>
                <td>{q.status}</td>
                <td>
                  {history ? (
                    q.fraud || "Honest"
                  ) : view === "partners" ? (
                    "Partner settles " + date((q.due ?? g.day) - 1)
                  ) : (
                    <div className="actions">
                      {["Pay", "Investigate"].map((choice) => (
                        <button
                          key={choice}
                          className="secondary"
                          onClick={() =>
                            dispatch({ kind: "claim", id: q.id, choice })
                          }
                        >
                          {choice}
                          {choice === "Investigate"
                            ? " " + money(g.p.audit)
                            : ""}
                        </button>
                      ))}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <p>
            {history
              ? "No decisions yet."
              : "No pending claims. Handlers review incoming claims automatically."}
          </p>
        )}
      </Box>
    </>
  );
}
export function Workforce() {
  const g = useGame(),
    t = g.teams;
  const pay = (i: number) => salary(g.p, i);
  return (
    <>
      <Summary
        items={{
          Employees: t.reduce((s, x) => s + x.count, 0),
          "Annual payroll": money(
            t.reduce((s, x, i) => s + x.count * pay(i), 0),
          ),
          "Base hiring skill": world.cities[g.office].talent + " / 5",
          "Staff satisfaction": Math.round(satisfaction(g)) + " / 100",
        }}
      />
      <Box title="Departments">
        <p>{officeBenefits[g.office]}</p>
        <Table
          head={[
            "Department",
            "Staff",
            "Skill",
            "Workload",
            "Output",
            "Sick leave",
            "Salary / yr",
          ]}
        >
          {t.map((x, i) => (
            <tr key={i}>
              <td>
                {world.teams[i]}
                <p>
                  {
                    [
                      "Risk selection",
                      "Settlement speed",
                      "Fraud detection",
                      "Case hints, offers and maps",
                      "Customer approval",
                      "Regulator risk",
                      "Staff retention",
                      "More precise market forecasts",
                      "Roadmap capacity and success",
                    ][i]
                  }
                </p>
              </td>
              <td>
                <div className="count">
                  <button
                    title={"Remove " + world.teams[i]}
                    disabled={!x.count}
                    onClick={() =>
                      dispatch({ kind: "staff", team: i, delta: -1 })
                    }
                  >
                    <Minus size={14} />
                  </button>
                  {x.count}
                  <button
                    title={"Hire " + world.teams[i]}
                    onClick={() =>
                      dispatch({ kind: "staff", team: i, delta: 1 })
                    }
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </td>
              <td>{x.skill.toFixed(1)} / 5</td>
              <td className={x.load > g.p.load ? "bad" : ""}>
                {!x.count
                  ? "Unstaffed"
                  : pct(100 * x.load) + (x.load > g.p.load ? " High" : "")}
              </td>
              <td
                className={efficiency(g, i) < 0.9 ? "bad" : ""}
                title="Output per employee compared with the basic systems"
              >
                {Math.round(100 * efficiency(g, i))}%
              </td>
              <td>{pct(100 * x.sick)}</td>
              <td>{money(pay(i))}</td>
            </tr>
          ))}
        </Table>
      </Box>
      <Box title="Professional development">
        <Slider
          title="Annual training per employee"
          min={0}
          max={30000}
          step={1000}
          value={g.rules.training}
          unit=" €"
          set={(n) => rule("training", n)}
        />
        <p>
          Staff gain {(g.rules.training / g.p.training).toFixed(2)} skill points
          per year, up to 5.
        </p>
      </Box>
    </>
  );
}
export function Investments() {
  const g = useGame();
  return (
    <>
      <Summary
        items={{
          Portfolio: money(invested(g)),
          "Market gain YTD": money(g.y.investments),
          "Recommended cash": money(g.p.buffer * required(g)),
        }}
      />
      <MarketDesk />
    </>
  );
}
const offerState: Record<string, string> = {
  pending: "Open",
  signed: "Signed",
  declined: "Declined",
  lapsed: "Lapsed",
  ended: "Ended",
};
// Analysts grade a partner's services once diligence is done.
function grades(g: Game, info: Partner) {
  const ours = baseDetection(g);
  const a = info.accept,
    c = info.claims;
  return {
    accept:
      (a.strict >= 0.7
        ? "Strict: turns away most risks your filters would flag."
        : a.strict >= 0.3
          ? "Average: binds some customers your filters would flag."
          : "Lax: binds nearly every customer, including risks your filters would flag.") +
      (a.conduct ? " Complaints about its sales are on record." : ""),
    claims:
      (c.days <= 6 ? "Fast" : c.days <= 12 ? "Average speed" : "Slow") +
      " (about " +
      c.days +
      " days). Fraud checks " +
      (c.detect >= ours * 1.15
        ? "stronger than yours"
        : c.detect >= ours * 0.85
          ? "similar to yours"
          : "weaker than yours") +
      " (" +
      pct(100 * c.detect) +
      " of fraud caught)." +
      (c.leakage > 1
        ? " Generous settlements: about " +
          pct(100 * (c.leakage - 1)) +
          " above the claim."
        : ""),
  };
}
function Service({
  name,
  terms,
  fee,
  on,
  set,
  effect,
  grade,
}: {
  name: string;
  terms: string;
  fee: number;
  on: boolean;
  set?: (v: boolean) => void;
  effect: string;
  grade?: string;
}) {
  return (
    <div className={"service " + (on ? "on" : "")}>
      <div>
        <b>{name}</b>
        <small>
          {terms === "none"
            ? "Not offered · you do this yourself"
            : terms === "required"
              ? "Required by the partner"
              : set
                ? "Optional"
                : on
                  ? "Chosen"
                  : "Not chosen"}
        </small>
        {terms !== "none" && <p>{effect}</p>}
        {terms !== "none" && grade && <p className="grade">{grade}</p>}
      </div>
      <div className="fee">
        {terms !== "none" && <span>+{pct(100 * fee)}</span>}
        {terms === "offered" && set ? (
          <input
            type="checkbox"
            aria-label={"Use the partner's " + name.toLowerCase()}
            checked={on}
            onChange={(e) => set(e.target.checked)}
          />
        ) : (
          terms !== "none" && <em>{on ? "Included" : "—"}</em>
        )}
      </div>
    </div>
  );
}
export function Partners() {
  const g = useGame(),
    arrived = g.offers
      .map((o, i) => ({ o, i }))
      .filter((x) => x.o.arrives <= g.day),
    [picked, pick] = useState(-1),
    [wanted, want] = useState<Record<number, Services>>({});
  if (!arrived.length)
    return (
      <Box title="No offers yet">
        <p>
          Partners approach you during the year with their portfolios. The
          first offer arrives soon.
        </p>
      </Box>
    );
  const id = arrived.some((x) => x.i === picked) ? picked : arrived[0].i,
    o = g.offers[id],
    info = world.partners[id],
    open = o.state === "pending",
    choice = wanted[id] ?? { accept: false, claims: false },
    services = open ? resolve(info, choice) : o.services,
    rate = commissionOf(info, services),
    preview = acquisitionPreview(g, id, services),
    t = serviceTerms(info),
    analysed = o.estimate > 0,
    grade = analysed ? grades(g, info) : null,
    line = world.lines[info.line],
    market = (g.rivals[0][info.line] + g.rivals[1][info.line]) / 2,
    claimsPerYear = o.policies * g.p["freq" + info.line];
  const total = o.history.reduce((s, r) => s + r.premium, 0),
    loss = o.history.reduce((s, r) => s + r.claims, 0);
  const set = (k: keyof Services) => (v: boolean) =>
    want({ ...wanted, [id]: { ...choice, [k]: v } });
  return (
    <div className="split narrow">
      <section className="box list">
        <h3>Portfolio offers</h3>
        {arrived.map(({ o: x, i }) => (
          <button
            key={i}
            className={id === i ? "active" : ""}
            onClick={() => pick(i)}
          >
            <span>
              {world.partners[i].name}
              <p>{world.lines[world.partners[i].line]}</p>
            </span>
            <b>{offerState[x.state]}</b>
          </button>
        ))}
      </section>
      <div className="stack">
        <Box title={info.name + " · " + info.role}>
          <small className="tag">{roleOf(info, services)}</small>
          <p>{info.pitch}</p>
          <Summary
            items={{
              "Product line": line,
              Policies: o.policies.toLocaleString(),
              "Annual premium": money(o.premium),
              "Purchase price": money(open ? o.price : o.paid),
            }}
          />
          <p>
            {info.product} · {pct(100 * info.cover)} cover · {money(info.excess)}{" "}
            deductible · tariff {pct((100 * o.base) / market)}{" "}
            of the market price ·{" "}
            {info.area >= 0 ? "Customers in " + city(info.area) : "Customers across Valdoria"}
            {info.ageMax ? " aged " + info.ageMin + "–" + info.ageMax : ""}
            {info.segment >= 0 ? " · " + segments[info.line][info.segment] + " only" : ""}
          </p>
          <p>
            {info.migration
              ? "Policies keep " + info.name + " terms until renewal and then move to your " + line.toLowerCase() + " product" +
                (g.products[info.line] ? "." : ". You do not sell it yet: launch it, or these customers leave at renewal.")
              : "Policies stay on " + info.name + "'s product and renew through the partner" +
                (info.growth ? ", which also sells to new customers" : "") +
                ". You carry the risk; you do not need your own " + line.toLowerCase() + " product."}
          </p>
          {open && (
            <p className="muted">
              Offer open until {date(o.arrives + Math.round(g.p.offerValid) - 1)}.
            </p>
          )}
        </Box>
        <Box title="Services and commission">
          <div className="services">
            <Service
              name="Distribution"
              terms={info.commission ? "required" : "none"}
              fee={info.commission}
              on={!!info.commission}
              effect={
                "Sells, renews and keeps the customer relationship. Expected retention " +
                pct(100 * info.retention) +
                (info.growth ? ", growth about " + pct(100 * info.growth) + " of the book a year." : ".")
              }
            />
            <Service
              name="Acceptance"
              terms={t.accept}
              fee={info.accept.fee}
              on={services.accept}
              set={open ? set("accept") : undefined}
              effect={
                services.accept
                  ? info.name + " binds policies on its own rules. Your underwriters skip about " + o.policies.toLocaleString() + " policies, and your filters do not apply."
                  : "Your acceptance rules screen new partner business and renewals; referrals go to your desk."
              }
              grade={grade?.accept}
            />
            <Service
              name="Claims handling"
              terms={t.claims}
              fee={info.claims.fee}
              on={services.claims}
              set={open ? set("claims") : undefined}
              effect={
                services.claims
                  ? info.name + " settles about " + Math.round(claimsPerYear).toLocaleString() + " claims a year at its own speed and standards; you pay them."
                  : "Your claims handlers take about " + Math.round(claimsPerYear).toLocaleString() + " extra claims a year."
              }
              grade={grade?.claims}
            />
          </div>
          <div className="commission">
            <span>Resulting commission</span>
            <strong>{pct(100 * rate)}</strong>
            <span>≈ {money(preview.commission)} a year on the current book</span>
          </div>
          {open && (
            <section className="decisionPreview">
              <strong>After purchase · estimate</strong>
              <p className={preview.margin < 0 ? "bad" : ""}>
                {money(Math.abs(preview.margin))} {preview.margin < 0 ? "below" : "above"} the solvency minimum after purchase.
                Collection fees {money(preview.arrears)} · added capital requirement {money(preview.reserve)}.
              </p>
              <p>{world.lines[o.line]} would represent {pct(100 * preview.concentration)} of annual premiums.
                {services.claims ? " The partner handles claims." : " Allow for about " + Math.round(preview.claims) + " additional claims a month at base frequency."}</p>
              <small>Uses the offered book before renewals, future claims and commission payments.</small>
            </section>
          )}
          {open && !analysed && (t.accept !== "none" || t.claims !== "none") && (
            <p className="muted">Analyse the offer to have your analysts grade these services.</p>
          )}
          {open && (
            <div className="actions">
              <button
                className="primary"
                disabled={g.cash < o.price || (!info.migration && g.suspended > g.day)}
                onClick={() => dispatch({ kind: "accept", id, services })}
              >
                Buy portfolio · {money(o.price)}
              </button>
              <button
                className="secondary"
                disabled={!g.teams[3].count || analysed || !!o.analysis || g.cash < g.p.analysisFee}
                onClick={() => dispatch({ kind: "analyse", id })}
              >
                Analyse · {money(g.p.analysisFee, true)}
              </button>
              <button className="danger" onClick={() => dispatch({ kind: "decline", id })}>
                Decline
              </button>
            </div>
          )}
          {o.state === "signed" && !info.migration && (
            <div className="actions">
              <button className="danger" onClick={() => dispatch({ kind: "terminate", id })}>
                End agreement
              </button>
              <small>Policies leave with {info.name} at their next renewal.</small>
            </div>
          )}
        </Box>
        {o.state !== "pending" && o.signed > 0 && (
          <Box title={"Your book with " + info.name + " this year"}>
            <PartnerLive id={id} />
          </Box>
        )}
        <Box title="Track record">
          <p>
            {info.years} years of history · {pct((loss / total) * 100)} reported loss ratio ·{" "}
            {info.years < 5
              ? "limited evidence, expect greater uncertainty."
              : "a longer record reduces uncertainty."}{" "}
            {analysed
              ? "Analyst forecast on your pricing basis: " + pct(o.estimate * 100) + " loss ratio."
              : o.analysis
                ? "Analysis pending · " + o.analysis + " workdays left."
                : !g.teams[3].count
                  ? "Hire an analyst for diligence."
                  : ""}
          </p>
          <Table head={["Year", "Premium", "Claims", "Loss ratio"]}>
            {o.history.map((r) => (
              <tr key={r.year}>
                <td>{r.year}</td>
                <td>{money(r.premium)}</td>
                <td>{money(r.claims)}</td>
                <td>{pct((100 * r.claims) / r.premium)}</td>
              </tr>
            ))}
          </Table>
        </Box>
      </div>
    </div>
  );
}
function PartnerLive({ id }: { id: number }) {
  const g = useGame(),
    r = partnerResults(g)[id],
    open = g.partnerQueue.filter((q) => q.partner === id).length;
  return (
    <>
      <Summary
        items={{
          "Policies in force": Math.round(partnerPolicies(g, id)).toLocaleString(),
          "Earned premium": money(r.earned),
          Claims: Math.round(r.claims).toLocaleString(),
          "Loss ratio": r.loss === null ? "—" : pct(r.loss),
        }}
      />
      <Summary
        items={{
          "New / lapsed": Math.round(r.added) + " / " + Math.round(r.lapsed),
          Commission: money(r.commission),
          "Combined ratio": r.combined === null ? "—" : pct(r.combined),
          "Open with partner": open,
        }}
      />
      <p>
        These policies and claims are part of your{" "}
        {world.lines[world.partners[id].line].toLowerCase()} book. Split any
        data room chart by source book to follow them, or point your analysts
        at {world.partners[id].name}'s book.
      </p>
    </>
  );
}
export { DataRoom } from "./DataRoom";
