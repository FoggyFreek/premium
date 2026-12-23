import { ArrowUpRight, MapPin } from "lucide-react";
import { Screen, screenNames } from "../../lib/screens";
import { world } from "../../engine/model";
import { biased, type opportunity } from "../../engine/underwriting";
import { useGame, go } from "../../stores/game";
import { city, pct, grouped, decimal } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("products");

const riskNotes = [
  "Collision claims rise in Brennick. Watch for suspicious repair bills.",
  "Heavy damage can make a single accident expensive. Check high-value vehicles.",
  "Theft waves hit bikes together. Frame registration helps deter fraud.",
  "Conflict can trigger many cancellations at once. Frequent travellers claim more.",
  "A single storm can damage many campers in one province.",
  "Saltmere flood exposure and regional storms can produce simultaneous losses.",
  "A theft wave can hit many homes at once. Check proof of ownership.",
  "Large claims can outweigh many small premiums. Watch object values.",
];

export function MarketBrief({
  line,
  m,
}: {
  line: number;
  m: ReturnType<typeof opportunity>;
}) {
  const g = useGame(),
    r = g.rules;
  const conduct =
    biased(r) ||
    world.traits.some(([k]) => r[k]) ||
    world.illegal.some(([k]) => r[k]);
  return (
    <section className="box brief">
      <div className="briefHeader">
        <h3>
          {tr(world.lines[line])} {tr("· Market potential")}
        </h3>
        <button className="secondary" onClick={() => go(Screen.Underwriting)}>
          {tr(screenNames[Screen.Underwriting])} <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="statCards briefNumbers">
        <div>
          {tr("Insurable objects")}
          <strong>{grouped(m.total)}</strong>
        </div>
        <div>
          {tr("Within reach")}
          <strong>{grouped(m.reachable)}</strong>
        </div>
        <div>
          {tr("Est. loss ratio")}
          <strong
            className={
              m.lossRatio === null
                ? ""
                : m.lossRatio >= 100
                  ? "bad"
                  : m.lossRatio >= 80
                    ? "amber"
                    : "good"
            }
          >
            {m.lossRatio === null ? "—" : pct(m.lossRatio)}
          </strong>
        </div>
      </div>
      {m.awareness && (
        <p>
          {tr(
            "Projected claims include public awareness ads and their fading effect over the next policy year.",
          )}
        </p>
      )}
      <details>
        <summary>
          <MapPin size={14} />{" "}
          {tr(m.active ? "Book concentration ·" : "Market concentration ·")}{" "}
          {city(m.region)} {pct(m.share * 100)}{" "}
          <span>{tr("Risk details")}</span>
        </summary>
        <div className="riskBreakdown">
          {m.shares.map((share, i) => (
            <div key={i}>
              <span>{tr(world.cities[i].label)}</span>
              <meter min={0} max={1} value={share} />
              <b>{pct(share * 100)}</b>
            </div>
          ))}
        </div>
        <p>
          {tr(riskNotes[line])}{" "}
          {tr(
            m.share > 0.5 ? "Over half your exposure is in one province." : "",
          )}
        </p>
        <p>
          <b className={conduct ? "bad" : "good"}>
            {tr("Reputation ·")} {tr(conduct ? "Exposed" : "Routine")}
          </b>{" "}
          {tr(
            conduct
              ? "Your treatment or exclusion rules invite complaints and scrutiny."
              : "Keep decisions consistent and settle valid claims promptly.",
          )}{" "}
          {grouped(m.excluded)}{" "}
          {tr("reachable objects currently fail your rules.")}
        </p>
        <p>
          {tr(
            "One object or cover per eligible household, scaled to the national population. Reach counts the groups your network can quote, including renewals. Actual demand is lower.",
          )}
        </p>
        <p>
          {tr("The draft projects")} {decimal(100 * m.frequency, 1)}{" "}
          {tr(
            "claim events per 100 policy-years. The loss ratio compares expected payouts with premium before expenses, weighted by likely buyers and renewals. It assumes current fraud checks and approval of referrals. Partner terms, shocks and emerging trends are excluded.",
          )}
        </p>
      </details>
    </section>
  );
}
