import { useState } from "react";
import { ChevronRight, LockKeyhole } from "lucide-react";
import { preventionReview } from "../../engine/review";
import { dispatch, reviewProduct, reviewProject } from "../../stores/game";
import { money, pct, date } from "../../lib/format";
import { world, type Game } from "../../engine/model";
import { REGION_MAX, REGION_MIN, REGION_STEP } from "../../engine/formulas";
import { impact, type Month } from "../../engine/analytics";
import {
  appliesTo,
  lineMeasures,
  measureById,
  pricingMeasures,
  type Measure,
} from "../../engine/risk";
import { Box } from "./Box";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export function Measures({
  g,
  line,
  all,
}: {
  g: Game;
  line: number;
  all: Month[];
}) {
  const [expanded, setExpanded] = useState<string>();
  const product = g.products[line],
    chosen = product?.measures ?? [];
  // Adoption counts only the object types a measure applies to.
  const review = preventionReview(g, line);
  const eligible = new Map<string, number>(),
    adopted = new Map<string, number>();
  const catalogue = lineMeasures(line),
    list = catalogue.filter(
      (m) => g.unlocked.includes(m.id) || chosen.includes(m.id),
    ),
    hidden = catalogue.length - list.length,
    service = catalogue.find((m) => m.project && !list.includes(m))?.project;
  for (const id of g.book) {
    const a = g.agents[id];
    if (a.line !== line) continue;
    const terms = g.contracts[id]?.measures ?? [];
    for (const m of list) {
      if (!appliesTo(m, a)) continue;
      eligible.set(m.id, (eligible.get(m.id) ?? 0) + a.count);
      if (terms.includes(m.id))
        adopted.set(m.id, (adopted.get(m.id) ?? 0) + a.count);
    }
  }
  function toggle(m: Measure) {
    if (!product) return;
    const measures = chosen.includes(m.id)
      ? chosen.filter((x) => x !== m.id)
      : [...chosen, m.id];
    dispatch({ kind: "product", line, value: { ...product, measures } });
  }
  return (
    <Box
      title={tr(world.lines[line] + " · Risk measures")}
      className="measures"
    >
      <details className="measureHelp">
        <summary>{tr("Policy terms")}</summary>
        <p>
          {tr(
            "New policies apply measures immediately. Existing policies switch at renewal.",
          )}
        </p>
      </details>
      {!product && <p>{tr(" Put the product on sale to change its terms.")}</p>}
      <div className="measureGrid">
        {pricingMeasures
          .filter((m) => g.unlocked.includes(m.id))
          .map((m) => (
            <article key={m.id} data-measure={m.id} className="on">
              <button
                type="button"
                className="measureName"
                aria-expanded={expanded === m.id}
                onClick={() =>
                  setExpanded(expanded === m.id ? undefined : m.id)
                }
              >
                <ChevronRight size={16} />
                <span>
                  <small className="tag">{tr("All products")}</small>
                  <b>{tr(m.name)}</b>
                </span>
              </button>
              <dl>
                <div>
                  <dt>{tr("Step")}</dt>
                  <dd>{pct(100 * REGION_STEP)}</dd>
                </div>
                <div>
                  <dt>{tr("Minimum")}</dt>
                  <dd>{pct(100 * (REGION_MIN - 1))}</dd>
                </div>
                <div>
                  <dt>{tr("Maximum")}</dt>
                  <dd>+{pct(100 * (REGION_MAX - 1))}</dd>
                </div>
              </dl>
              <button
                type="button"
                className="secondary small"
                onClick={() => reviewProduct(line)}
              >
                {tr("Review pricing")}
              </button>
              {expanded === m.id && (
                <div className="measureDetails">
                  <p>{tr(m.info)}</p>
                </div>
              )}
            </article>
          ))}
        {list.map((m) => {
          const on = chosen.includes(m.id),
            since = [...g.measureLog]
              .reverse()
              .find((e) => e.id === m.id && e.on),
            est = impact(all, m, on ? since?.day : undefined, g.p),
            comparison = est.comparison;
          const base = eligible.get(m.id) ?? 0,
            share = base ? (100 * (adopted.get(m.id) ?? 0)) / base : 0;

          const open = expanded === m.id;
          const data = est.combined !== null;
          const effects: [string, string][] = [];
          if (m.effects) {
            for (const effect of m.effects) {
              const split = effect.lastIndexOf(" −");
              if (split >= 0)
                effects.push([
                  tr(effect.slice(0, split)),
                  effect.slice(split + 1),
                ]);
              else if (effect === "No cover in the first 14 days")
                effects.push([tr("Waiting period"), tr("14 days")]);
              else effects.push([tr(m.kind), tr(effect)]);
            }
          } else if (m.exclude)
            effects.push([
              tr("Declines"),
              m.subset ? tr(m.subset) : m.segments.map((v) => tr(v)).join(", "),
            ]);
          else {
            const reduction = (factor: number) =>
              "−" + Math.round(100 * (1 - factor)) + "%";
            if (m.freq < 1)
              effects.push([
                tr("{0} frequency", tr(m.peril)),
                reduction(m.freq),
              ]);
            if (m.sev < 1)
              effects.push([
                tr("{0} claim size", tr(m.peril)),
                reduction(m.sev),
              ]);
            if (m.demand < 1) effects.push([tr("Demand"), reduction(m.demand)]);
          }
          if (m.cost) effects.push([tr("Per policy / yr"), money(m.cost)]);

          return (
            <article key={m.id} data-measure={m.id} className={on ? "on" : ""}>
              <button
                type="button"
                className="measureName"
                aria-expanded={open}
                onClick={() => setExpanded(open ? undefined : m.id)}
              >
                <ChevronRight size={16} />
                <span>
                  <small className={"tag " + m.kind.toLowerCase()}>
                    {tr(m.kind)}
                  </small>
                  <b>{tr(m.name)}</b>
                </span>
              </button>
              <dl>
                <div>
                  <dt>{tr(m.exclude ? "Claims / yr" : "Est. saved / yr")}</dt>
                  <dd>{data ? money(est.saved) : "—"}</dd>
                </div>
                <div>
                  <dt>{tr(m.exclude ? "Premium / yr" : "Cost / yr")}</dt>
                  <dd>
                    {data ? money(m.exclude ? est.premium : est.cost) : "—"}
                  </dd>
                </div>
                <div>
                  <dt>{tr(!on && share ? "Old terms" : "Adoption")}</dt>
                  <dd>{base ? pct(share) : "—"}</dd>
                </div>
              </dl>
              <button
                type="button"
                className={on ? "secondary small" : "primary small"}
                disabled={!product}
                onClick={() => toggle(m)}
              >
                {tr(on ? "Remove" : "Add to terms")}
              </button>
              <div className="chips measureEffects">
                {data && (
                  <span>
                    <em>{tr("Est. net / yr")}</em>{" "}
                    <b className={est.net < 0 ? "bad" : "good"}>
                      {money(est.net)}
                    </b>
                  </span>
                )}
                {est.combined !== null && est.projected !== null && (
                  <span>
                    <em>{tr("Projected product COR")}</em>{" "}
                    <b>
                      {pct(est.combined)} → {pct(est.projected)}
                    </b>
                  </span>
                )}
                {effects.map(([label, value]) => (
                  <span key={label}>
                    <em>{label}</em> <b>{value}</b>
                  </span>
                ))}
              </div>
              {open && (
                <div className="measureDetails">
                  <p>
                    {m.segments.length > 0 && !m.exclude && (
                      <b>{tr(m.segments.join(" · "))} · </b>
                    )}
                    {tr(m.info)}
                  </p>
                  {data ? (
                    <p>
                      {tr(
                        "Estimate based on {0} complete months before the change. It assumes full adoption and unchanged demand. Net savings deduct device costs and any premium lost to excluded groups. Estimates overlap.",
                        est.months,
                      )}
                    </p>
                  ) : (
                    <p>
                      {tr(
                        "A projection needs earned premium in a complete month before adoption.",
                      )}
                    </p>
                  )}
                  {on && since && (
                    <dl>
                      <div>
                        <dt>{tr("Since")}</dt>
                        <dd>{date(since.day)}</dd>
                      </div>
                      {comparison?.before != null &&
                        comparison.after != null && (
                          <div>
                            <dt>{tr("Observed product loss ratio")}</dt>
                            <dd>
                              {pct(comparison.before)} → {pct(comparison.after)}
                            </dd>
                          </div>
                        )}
                    </dl>
                  )}
                  {on && since && (
                    <p>
                      {comparison?.before != null && comparison.after != null
                        ? tr(
                            "Comparing {0} full months before adoption with the latest {0} full months after it. Prices, other measures and events also affect the result.",
                            comparison.months,
                          )
                        : tr(
                            "The comparison needs complete months with earned premium before and after adoption.",
                          )}
                    </p>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {hidden > 0 && (
        <details className="measureHelp">
          <summary>
            <LockKeyhole size={14} />{" "}
            {tr(
              hidden === 1
                ? "{0} undiscovered measure"
                : "{0} undiscovered measures",
              hidden,
            )}
          </summary>
          {hidden > (service ? 1 : 0) && (
            <p>
              {tr(
                "Follow leads in Studies to narrow down the risk. Once the cause is confirmed, each follow-up question can unlock one more measure.",
              )}
            </p>
          )}{" "}
          {service && (
            <button
              type="button"
              className="link"
              onClick={() => reviewProject(service)}
            >
              {tr("Develop the provider network to unlock a service option.")}
            </button>
          )}
        </details>
      )}
      {review.groups.size > 0 && (
        <section className="measureHistory">
          <strong>
            {tr("Estimated losses avoided · last")}{" "}
            {tr(
              review.quarters === 1
                ? "{0} completed quarter"
                : "{0} completed quarters",
              review.quarters,
            )}
          </strong>
          {[...review.groups].map(([key, amount]) => (
            <div key={key}>
              <span>
                {key
                  .split(",")
                  .map((id) => tr(measureById.get(id)?.name))
                  .join(" + ")}
              </span>
              <b>{money(amount)}</b>
            </div>
          ))}
          <details>
            <summary>{tr("How it’s estimated")}</summary>
            <p>
              {tr(
                "Based on insured risks sampled with and without prevention, before device costs. Combined measures share one estimate.",
              )}
            </p>
          </details>
        </section>
      )}
    </Box>
  );
}
