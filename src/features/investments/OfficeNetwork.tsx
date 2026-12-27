import { Metrics } from "../../components/Metrics";
import { useEffect, useRef } from "react";
import { Help } from "../../components/Help";
import { ArrowUpRight } from "lucide-react";
import { totals } from "../../engine/campaign";
import { type Game, world } from "../../engine/model";
import {
  marketAccess,
  nationalAccess,
  officeLevel,
  officeNames,
  officePreview,
  officeRent,
  totalRent,
} from "../../engine/offices";
import { provinceResults } from "../../engine/review";
import { date, money, pct, rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { networkFocus, reviewOffice } from "../../stores/game";

const tr = translator("investments");
export function OfficeNetwork({ g }: { g: Game }) {
  const rows = provinceResults(g);
  const section = useRef<HTMLElement>(null);
  const focus = networkFocus;
  useEffect(() => {
    if (focus) section.current?.scrollIntoView?.({ block: "start" });
  }, [focus]);
  return (
    <section ref={section} className="box marketDesk officeNetwork">
      <div className="marketHeading">
        <h3>{tr("Office network")}</h3>
        <Help label={tr("Office network")}>
          {tr(
            "Each office needs enough cash and underwriting profit to cover construction. Building reduces both.",
          )}{" "}
          {tr(
            "Year to date across direct and partner policies. Select a capital, then choose Regional office to build or upgrade.",
          )}
        </Help>
      </div>
      <Metrics
        items={[
          [
            tr("National access"),
            pct(100 * nationalAccess(g)),
            nationalAccess(g),
          ],
          [tr("Annual rent"), money(totalRent(g))],
          [
            tr("Underwriting profit to date"),
            money(Math.floor(totals(g).underwriting)),
          ],
        ]}
      />
      <div className="table pinnedTable networkTable">
        <table aria-label={tr("Provincial results")}>
          <thead>
            <tr>
              {[
                "Province",
                "Office",
                "Access",
                "Annual rent",
                "Policies",
                "Earned premium",
                "Reported claims",
                "Loss ratio",
              ].map((label) => (
                <th scope="col" key={label}>
                  {tr(label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {world.cities.map((city, i) => {
              const r = rows[i],
                reach = marketAccess(g, i),
                plan = officePreview(g, i),
                office = g.offices[i];
              return (
                <tr key={i}>
                  <th scope="row">
                    <button onClick={() => reviewOffice(i)}>
                      <strong>{city.name}</strong> <ArrowUpRight size={14} />
                    </button>
                  </th>
                  <td>
                    <span className={i === g.office ? "amber" : undefined}>
                      {tr(officeNames[officeLevel(g, i)])}
                    </span>
                    {!g.ending && plan?.inTime && (
                      <p className={plan.canBuild ? "good" : undefined}>
                        {plan.shortfall > 0
                          ? tr(
                              "{0} more profit needed",
                              money(Math.ceil(plan.shortfall)),
                            )
                          : plan.canBuild
                            ? tr("Ready to build · {0}", money(plan.price))
                            : tr("{0} cash needed", money(plan.price))}
                      </p>
                    )}
                    {office.opens > 0 && (
                      <p>
                        {tr(
                          "{0} opens {1}",
                          tr(officeNames[office.level + 1]),
                          date(office.opens).replaceAll(" ", "\u00a0"),
                        )}
                      </p>
                    )}
                  </td>
                  <td data-label={tr("Access")}>
                    <span className="networkAccess">
                      <span aria-hidden="true">
                        <span style={{ width: reach * 100 + "%" }} />
                      </span>
                      {rounded(100 * reach)}%
                    </span>
                  </td>
                  <td data-label={tr("Annual rent")}>
                    {money(officeRent(g, i))}
                  </td>
                  <td data-label={tr("Policies")}>{rounded(r.policies)}</td>
                  <td data-label={tr("Earned premium")}>{money(r.earned)}</td>
                  <td data-label={tr("Reported claims")}>
                    {money(r.reported)}
                  </td>
                  <td data-label={tr("Loss ratio")}>
                    {r.earned ? pct((100 * r.reported) / r.earned) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>{tr("Year to date · Select a capital to build or upgrade.")}</p>
    </section>
  );
}
