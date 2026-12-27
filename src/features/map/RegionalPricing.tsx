import { Building2, House } from "lucide-react";
import { Help } from "../../components/Help";
import {
  regionFactor,
  world,
  type Game,
  type LocalPrices,
} from "../../engine/model";
import { basisOf, observedFactor, type Republic } from "../../engine/republic";
import { perilShares } from "../../engine/risk";
import { decimal } from "../../lib/format";
import { translator } from "../../lib/i18n";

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
  const zone =
    ids.length > 1
      ? undefined
      : rep.sites[ids[0]].kind === "city"
        ? "city"
        : "towns";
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
                "Set regional rates in Products & pricing for new policies and renewals. When rates differ, the capital comes first, then the surrounding towns and villages.",
              )}
            </>
          )}
          {ids.length > 1 && (
            <>
              {" "}
              {tr(
                "Province figures are averages. Local risk affects claims. Only your regional settings change prices by location.",
              )}
            </>
          )}
        </Help>
      </h3>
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
                      <RegionPrice g={g} line={l} area={area} zone={zone} />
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

function RegionPrice({
  g,
  line,
  area,
  zone,
}: {
  g: Game;
  line: number;
  area: number;
  zone?: keyof LocalPrices;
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
  const province = tr(world.cities[area].label);
  const city = regionFactor(x, area, "city");
  const towns = regionFactor(x, area, "towns");
  const split = !zone && city !== towns;
  function adjustment(factor: number, capital: boolean) {
    const pct = Math.round((factor - 1) * 100);
    const Icon = capital ? Building2 : House;
    const product = tr(world.lines[line]);
    const label =
      !split && !zone
        ? tr("{0} price in {1}", product, province)
        : capital
          ? tr("{0} city price in {1}", product, province)
          : tr("{0} outskirts price in {1}", product, province);
    return (
      <span
        className={"regionPrice" + (pct > 0 ? " up" : pct < 0 ? " down" : "")}
      >
        {split && <Icon aria-hidden="true" size={12} />}
        <output aria-label={label}>
          {tr(pct > 0 ? "+" + pct : pct < 0 ? "−" + -pct : "±0")}%
        </output>
      </span>
    );
  }
  if (!split)
    return zone === "towns" ? adjustment(towns, false) : adjustment(city, true);
  return (
    <>
      {adjustment(city, true)}
      <br />
      {adjustment(towns, false)}
    </>
  );
}
