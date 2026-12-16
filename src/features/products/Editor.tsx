import { useState } from "react";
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
import { ArrowUpRight } from "lucide-react";
import { Screen } from "../../lib/screens";
import { Help } from "../../components/Help";
import { costPressure, overhead, specialist } from "../../engine/growth";
import { MarketBrief } from "./MarketBrief";
import { opportunity } from "../../engine/underwriting";
import { lineMeasures } from "../../engine/risk";
import { useGame, dispatch, go } from "../../stores/game";
import { money, pct } from "../../lib/format";
import {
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
  protection,
} from "../../engine/model";
import { Box } from "../../components/Box";
import { Slider } from "../../components/Slider";
import { Toggle } from "../../components/Toggle";

const tip = {
  background: "#101827",
  border: "1px solid #536078",
  borderRadius: 6,
  color: "white",
};

export function Editor({ line }: { line: number }) {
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
        <p>Overhead <strong>{money(overhead(g))}/yr</strong>
          {specialist(g, line) && " · Focused marketing"}
          <Help label="portfolio outlook">
            Overhead rises from 25% to 100% of local rates as annual premiums reach {money(5e6)}.
            The sales boost is full for 1–2 products, half for 3 and zero for 4 or more.
          </Help>
        </p>
        {g.period >= 4 && <p className="amber">
          Claim costs vs launch · +{costPressure(g,line)}% now
          {g.period + 1 < g.p.years && <> · +{costPressure(g,line,g.period+1)}% next year</>}
          <Help label="claim costs">From year six, costs rise 4 percentage points per year up to 60%.
            Two lines rotate every two years with 30 extra points, rising to 40 in year eleven.</Help>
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
          <p>Changes apply at sale or renewal.</p>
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
          {value < 0.15 ? "Low protection · " : ""}On a {money(severity)} loss, this policy pays {money(Math.max(0, severity * x.cover - x.excess))}.
          {" "}· Average cover {pct(value * 100)}
        </p>
        <div className="options">
          <Toggle
            title={"Bundle discount · −" + pct(g.p.bundle * 100) + " for 4+ products"}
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
            <button type="button" className="link" onClick={() => go(Screen.Country)}>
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
                <button type="button" className="link" onClick={() => go(Screen.DataRoom)}>
                  data room
                </button>
                {available.length ? "." : " and ask them to find out why."}
              </p>
              {available.length > 0 && (
                <div className="options">
                  {available.map((m) => (
                    <Toggle
                      key={m.id}
                      title={m.kind + " · " + m.name + (m.cost ? " · " + money(m.cost) + "/policy/yr" : "")}
                      info={m.info}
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
        <p>Claim-free discount · {pct(g.p.noClaim * 100)}
          <Help label="final price">Location, age, object value and claims history affect each quote.</Help>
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
          Buyers switch at 50% above market.
          <Help label="price sensitivity">Reputation matters within 10% of market. Regional prices, surcharges and discounts count at purchase and renewal.</Help>
        </p>
        <p>
          {Math.round(forecast.expectedQuotes).toLocaleString("en-GB")} direct quotes →{" "}
          <strong>{Math.round(forecast.expectedPolicies).toLocaleString("en-GB")}</strong> policies/yr including renewals
          {" "}· Veritas {money(g.rivals[0][line])} · Harbour Mutual {money(g.rivals[1][line])}
        </p>
      </Box>
    </div>
  );
}
