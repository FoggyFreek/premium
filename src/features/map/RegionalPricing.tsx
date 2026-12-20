import { Minus, Plus } from "lucide-react";
import { Help } from "../../components/Help";
import {
  regionFactor,
  REGION_MIN,
  REGION_MAX,
  REGION_STEP,
  world,
  type Game,
} from "../../engine/model";
import { basisOf, observedFactor, type Republic } from "../../engine/republic";
import { perilShares } from "../../engine/risk";
import { decimal, rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { dispatch } from "../../stores/game";

const tr = translator("map");
const multiple = (value: number) => decimal(value, 2) + "×";

export function RegionalPricing({
  g,
  rep,
  ids,
  area,
  pub,
}: {
  g: Game;
  rep: Republic;
  ids: number[];
  area: number;
  pub: number;
}) {
  const from = Math.max(0, pub - 3);
  const population = ids.reduce((n, id) => n + rep.sites[id].pop, 0);
  const heading = tr("Regional risk and pricing");
  return (
    <section className="regionalPricing">
      <h3>
        {heading}
        <Help label={heading}>
          {tr(
            "Historical risk estimates claim frequency from 1995–2024, giving more weight to later years. Recent risk uses the last three published years. Arrows mark a difference of more than 12% from historical risk.",
          )}{" "}
          {tr(
            "Claim cost compares repair or replacement costs. Demand compares new sales at the same price. Both use the starting estimates.",
          )}
          {g.office >= 0 && (
            <>
              {" "}
              {tr(
                "Your price then adjusts the premium for new policies and renewals throughout {0}.",
                tr(world.cities[area].label),
              )}
            </>
          )}
          {ids.length > 1 && (
            <>
              {" "}
              {tr(
                "Province figures are averages. Each settlement has its own premium factor.",
              )}
            </>
          )}
        </Help>
      </h3>
      <p className="hint">
        {tr(
          "Premiums automatically reflect {0}% of the difference between historical risk and the national average. Your regional price adjustment applies on top.",
          rounded(100 * g.p.locationRating),
        )}
      </p>
      <div className="pricingScroll">
        <table aria-label={heading}>
          <thead>
            <tr>
              <th scope="col">{tr("Product")}</th>
              <th scope="col">{tr("Historical risk")}</th>
              <th scope="col">{tr("Past\n3-yr risk")}</th>
              <th scope="col">{tr("Claim cost")}</th>
              <th scope="col">{tr("Demand")}</th>
              {g.office >= 0 && <th scope="col">{tr("Your price")}</th>}
            </tr>
          </thead>
          <tbody>
            {world.lines.map((line, l) => {
              const historical = basisOf(rep, ids, l);
              const recent = observedFactor(rep, ids, l, from, pub - 1);
              const gap = recent / historical;
              let cost = 0,
                demand = 0;
              for (const id of ids) {
                const local = rep.local[id][l];
                const weight = rep.sites[id].pop / population;
                demand += weight * local.demand;
                local.history.forEach((factor, k) => {
                  cost +=
                    weight * factor * perilShares[l][k] * local.severity[k];
                });
              }
              return (
                <tr key={line}>
                  <th scope="row">{tr(line)}</th>
                  <td>{multiple(historical)}</td>
                  <td className={gap > 1.12 ? "bad" : gap < 0.88 ? "good" : ""}>
                    {multiple(recent)}
                    {gap > 1.12 ? " ▲" : gap < 0.88 ? " ▼" : ""}
                  </td>
                  <td>{multiple(cost / historical)}</td>
                  <td>{multiple(demand)}</td>
                  {g.office >= 0 && (
                    <td>
                      <RegionPrice g={g} line={l} area={area} />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// A product's price factor for one province, in 5% steps.
function RegionPrice({
  g,
  line,
  area,
}: {
  g: Game;
  line: number;
  area: number;
}) {
  const x = g.products[line];
  if (!x)
    return (
      <span
        className="regionPrice off"
        title={tr("{0} is not on sale", tr(world.lines[line]))}
      >
        —
      </span>
    );
  const f = regionFactor(x, area),
    pct = Math.round((f - 1) * 100),
    product = tr(world.lines[line]),
    province = tr(world.cities[area].label),
    set = (v: number) => dispatch({ kind: "region", line, area, value: v });
  return (
    <span
      className={"regionPrice" + (pct > 0 ? " up" : pct < 0 ? " down" : "")}
    >
      <button
        type="button"
        aria-label={tr("Lower {0} price in {1}", product, province)}
        disabled={f <= REGION_MIN + 1e-9}
        onClick={() => set(f - REGION_STEP)}
      >
        <Minus size={12} />
      </button>
      <output aria-label={tr("{0} price in {1}", product, province)}>
        {tr(pct > 0 ? "+" + pct : pct < 0 ? "−" + -pct : "±0")}%
      </output>
      <button
        type="button"
        aria-label={tr("Raise {0} price in {1}", product, province)}
        disabled={f >= REGION_MAX - 1e-9}
        onClick={() => set(f + REGION_STEP)}
      >
        <Plus size={12} />
      </button>
    </span>
  );
}
