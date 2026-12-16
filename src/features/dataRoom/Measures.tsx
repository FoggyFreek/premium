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

export function Measures({ g, line, all }: { g: Game; line: number; all: Month[] }) {
  const product = g.products[line],
    chosen = product?.measures ?? [];
  // Adoption counts only the object types a measure applies to.
  const review = preventionReview(g, line);
  const eligible = new Map<string, number>(),
    adopted = new Map<string, number>();
  const catalogue = lineMeasures(line),
    list = catalogue.filter((m) => g.unlocked.includes(m.id) || chosen.includes(m.id)),
    hidden = catalogue.length - list.length;
  for (const id of g.book) {
    const a = g.agents[id];
    if (a.line !== line) continue;
    const terms = g.contracts[id]?.measures ?? [];
    for (const m of list) {
      if (!covers(m, line, a.segment)) continue;
      eligible.set(m.id, (eligible.get(m.id) ?? 0) + a.count);
      if (terms.includes(m.id)) adopted.set(m.id, (adopted.get(m.id) ?? 0) + a.count);
    }
  }
  function toggle(m: Measure) {
    if (!product) return;
    const measures = chosen.includes(m.id) ? chosen.filter((x) => x !== m.id) : [...chosen, m.id];
    dispatch({ kind: "product", line, value: { ...product, measures } });
  }
  return (
    <Box title={world.lines[line] + " · Risk measures"} className="measures">
      <p>
        New policies apply measures immediately. Existing policies switch at renewal.
        {!product && " Put the product on sale to change its terms."}
      </p>
      {review.groups.size > 0 && (
        <section className="decisionPreview">
          <strong>Estimated losses avoided · last {review.quarters} completed {review.quarters === 1 ? "quarter" : "quarters"}</strong>
          {[...review.groups].map(([key, amount]) => (
            <p key={key}>{key.split(",").map(id => measureById.get(id)?.name).join(" + ")} · {money(amount)}</p>
          ))}
          <small>Based on insured risks sampled with and without prevention, before device costs. Combined measures share one estimate.</small>
        </section>
      )}
      {!list.length && (
        <div className="locked">
          <LockKeyhole size={18} />
          <p>
            Investigate high claims to unlock measures for {world.lines[line].toLowerCase()}.
          </p>
        </div>
      )}
      <div className="measureGrid">
        {list.map((m) => {
          const on = chosen.includes(m.id),
            est = impact(all, m),
            since = [...g.measureLog].reverse().find((e) => e.id === m.id && e.on);
          const base = eligible.get(m.id) ?? 0,
            share = base ? (100 * (adopted.get(m.id) ?? 0)) / base : 0;
          const effects = m.effects
            ? m.effects
            : m.exclude
            ? ["Declines " + m.segments.join(", ").toLowerCase()]
            : [
                m.freq < 1 && m.peril + " frequency −" + Math.round(100 * (1 - m.freq)) + "%",
                m.sev < 1 && m.peril + " claim size −" + Math.round(100 * (1 - m.sev)) + "%",
                m.demand < 1 && "Demand −" + Math.round(100 * (1 - m.demand)) + "%",
                m.cost > 0 && money(m.cost) + " per policy a year",
              ].filter(Boolean);
          return (
            <article key={m.id} className={on ? "on" : ""}>
              <div className="measureHead">
                <small className={"tag " + m.kind.toLowerCase()}>{m.kind}</small>
                {m.segments.length > 0 && !m.exclude && <small>{m.segments.join(" · ")}</small>}
              </div>
              <b>{m.name}</b>
              <p>{m.info}</p>
              <div className="chips">
                {effects.map((e) => (
                  <span key={String(e)}>{e}</span>
                ))}
              </div>
              <p className="estimate">
                {est.policies || est.saved
                  ? m.exclude
                    ? "Last 12 months: " + money(est.saved) + " claims against " + money(est.premium) + " premium"
                    : "Est. " + money(est.saved) + " fewer claims a year" + (est.cost ? " for " + money(est.cost) + " in devices" : "")
                  : "No data for this product yet"}
              </p>
              <div className="measureFoot">
                <span>
                  {on
                    ? (since ? "Since " + date(since.day) + " · " : "") + pct(share) + " of eligible policies"
                    : share
                      ? pct(share) + " still on old terms"
                      : ""}
                </span>
                <button type="button" className={on ? "secondary small" : "primary small"} disabled={!product} onClick={() => toggle(m)}>
                  {on ? "Remove" : "Add to terms"}
                </button>
              </div>
            </article>
          );
        })}
        {hidden > 0 && (
          <article className="undiscovered">
            <LockKeyhole size={18} />
            <b>
              {hidden} undiscovered measure{hidden === 1 ? "" : "s"}
            </b>
            <p>Use analyst reviews and root-cause studies to discover measures.</p>
          </article>
        )}
      </div>
    </Box>
  );
}
