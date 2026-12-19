import { LockKeyhole } from "lucide-react";
import { preventionReview } from "../../engine/review";
import { dispatch } from "../../stores/game";
import { money, pct, date } from "../../lib/format";
import { world, type Game } from "../../engine/model";
import { impact, type Month } from "../../engine/analytics";
import {
  covers,
  lineMeasures,
  measureById,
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
    hidden = catalogue.length - list.length;
  for (const id of g.book) {
    const a = g.agents[id];
    if (a.line !== line) continue;
    const terms = g.contracts[id]?.measures ?? [];
    for (const m of list) {
      if (!covers(m, line, a.segment)) continue;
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
      <p>
        {tr(
          "New policies apply measures immediately. Existing policies switch at renewal.",
        )}
        {tr(!product && " Put the product on sale to change its terms.")}
      </p>
      {review.groups.size > 0 && (
        <section className="decisionPreview">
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
            <p key={key}>
              {key
                .split(",")
                .map((id) => tr(measureById.get(id)?.name))
                .join(" + ")}{" "}
              · {money(amount)}
            </p>
          ))}
          <small>
            {tr(
              "Based on insured risks sampled with and without prevention, before device costs. Combined measures share one estimate.",
            )}
          </small>
        </section>
      )}
      {!list.length && (
        <div className="locked">
          <LockKeyhole size={18} />
          <p>
            {tr("Investigate high claims to unlock measures for")}{" "}
            {tr(world.lines[line]).toLowerCase()}.
          </p>
        </div>
      )}
      <div className="measureGrid">
        {list.map((m) => {
          const on = chosen.includes(m.id),
            est = impact(all, m),
            since = [...g.measureLog]
              .reverse()
              .find((e) => e.id === m.id && e.on);
          const base = eligible.get(m.id) ?? 0,
            share = base ? (100 * (adopted.get(m.id) ?? 0)) / base : 0;
          const effects = m.effects
            ? m.effects
            : m.exclude
              ? [
                  tr(
                    "Declines {0}",
                    m.segments
                      .map((v) => tr(v))
                      .join(", ")
                      .toLowerCase(),
                  ),
                ]
              : [
                  m.freq < 1 &&
                    tr(
                      "{0} frequency −{1}%",
                      tr(m.peril),
                      Math.round(100 * (1 - m.freq)),
                    ),
                  m.sev < 1 &&
                    tr(
                      "{0} claim size −{1}%",
                      tr(m.peril),
                      Math.round(100 * (1 - m.sev)),
                    ),
                  m.demand < 1 &&
                    tr("Demand −{0}%", Math.round(100 * (1 - m.demand))),
                  m.cost > 0 && tr("{0} per policy a year", money(m.cost)),
                ].filter(Boolean);
          return (
            <article key={m.id} className={on ? "on" : ""}>
              <div className="measureHead">
                <small className={"tag " + m.kind.toLowerCase()}>
                  {tr(m.kind)}
                </small>
                {m.segments.length > 0 && !m.exclude && (
                  <small>{tr(m.segments.join(" · "))}</small>
                )}
              </div>
              <b>{tr(m.name)}</b>
              <p>{tr(m.info)}</p>
              <div className="chips">
                {effects.map((e) => (
                  <span key={String(e)}>{tr(e)}</span>
                ))}
              </div>
              <p className="estimate">
                {est.policies || est.saved
                  ? m.exclude
                    ? tr(
                        "Last 12 months: {0} claims against {1} premium",
                        money(est.saved),
                        money(est.premium),
                      )
                    : est.cost
                      ? tr(
                          "Est. {0} fewer claims a year for {1} in devices",
                          money(est.saved),
                          money(est.cost),
                        )
                      : tr("Est. {0} fewer claims a year", money(est.saved))
                  : tr("No data for this product yet")}
              </p>
              <div className="measureFoot">
                <span>
                  {tr(
                    on
                      ? (since ? "Since " + date(since.day) + " · " : "") +
                          pct(share) +
                          " of eligible policies"
                      : share
                        ? pct(share) + " still on old terms"
                        : "",
                  )}
                </span>
                <button
                  type="button"
                  className={on ? "secondary small" : "primary small"}
                  disabled={!product}
                  onClick={() => toggle(m)}
                >
                  {tr(on ? "Remove" : "Add to terms")}
                </button>
              </div>
            </article>
          );
        })}
        {hidden > 0 && (
          <article className="undiscovered">
            <LockKeyhole size={18} />
            <b>
              {tr(
                hidden === 1
                  ? "{0} undiscovered measure"
                  : "{0} undiscovered measures",
                hidden,
              )}
            </b>
            <p>
              {tr(
                "Use analyst reviews and root-cause studies to discover measures.",
              )}
            </p>
          </article>
        )}
      </div>
    </Box>
  );
}
