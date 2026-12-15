import { useState } from "react";
import { ShieldCheck, ArrowUpRight, MapPin } from "lucide-react";
import { world } from "./engine/model";
import { biased, filters, type opportunity, flags } from "./engine/underwriting";
import { useGame, dispatch, city, money, pct, go } from "./store";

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
const num = (n: number) => n.toLocaleString("en-GB");
export function MarketBrief({ line, m }: { line: number; m: ReturnType<typeof opportunity> }) {
  const g = useGame(),
    r = g.rules;
  const conduct =
    biased(r) ||
    world.traits.some(([k]) => r[k]) ||
    world.illegal.some(([k]) => r[k]);
  return (
    <section className="box brief">
      <div className="briefHeader">
        <h3>{world.lines[line]} · Market potential</h3>
        <button className="secondary" onClick={() => go(2)}>
          Underwriting <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="briefNumbers">
        <div>
          Insurable objects<strong>{num(m.total)}</strong>
        </div>
        <div>
          Within reach<strong>{num(m.reachable)}</strong>
        </div>
        <div>
          Est. loss ratio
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
      <details>
        <summary>
          <MapPin size={14} /> {m.active ? "Book" : "Market"} concentration ·{" "}
          {city(m.region)} {pct(m.share * 100)} <span>Risk details</span>
        </summary>
        <div className="riskBreakdown">
          {m.shares.map((share, i) => (
            <div key={i}>
              <span>{world.cities[i].label}</span>
              <meter min={0} max={1} value={share} />
              <b>{pct(share * 100)}</b>
            </div>
          ))}
        </div>
        <p>
          {riskNotes[line]}{" "}
          {m.share > 0.5 ? "Over half your exposure is in one province." : ""}
        </p>
        <p>
          <b className={conduct ? "bad" : "good"}>
            Reputation · {conduct ? "Exposed" : "Routine"}
          </b>{" "}
          {conduct
            ? "Your treatment or exclusion rules invite complaints and scrutiny."
            : "Keep decisions consistent and settle valid claims promptly."}{" "}
          {num(m.excluded)} reachable objects currently fail your rules.
        </p>
        <p>
          One object or cover per eligible household, scaled to the national
          population. Reach counts the groups your network can quote, including
          renewals. Actual demand is lower.
        </p>
        <p>
          The draft projects {(100 * m.frequency).toFixed(1)} claim events per 100
          policy-years. The loss ratio compares expected payouts with premium
          before expenses, weighted by likely buyers and renewals. It assumes
          current fraud checks and approval of referrals. Partner terms, shocks
          and emerging trends are excluded.
        </p>
      </details>
    </section>
  );
}

export function Acceptance() {
  const g = useGame(),
    d = g.desk,
    r = g.rules;
  const [history, show] = useState(false);
  const [page, setPage] = useState(0);
  const list = history ? d.recent : d.pending;
  const start = 5 * Math.min(page, Math.max(0, Math.ceil(list.length / 5) - 1));
  const change = (key: string, value: number) =>
    dispatch({ kind: "rule", key, value });
  return (
    <div className="split intake">
      <section className="box">
        <h3>Acceptance rules</h3>
        <p>
          Choose how to handle each risk. Decline takes priority. Review applies
          to new business only. Renewals pass unless a decline rule applies.
        </p>
        {filters.map(([key, title, info]) => (
          <label className="option" key={key}>
            <span>
              {title}
              <p>{info}</p>
            </span>
            <select
              aria-label={title}
              value={r[key] || 0}
              onChange={(e) => change(key, +e.target.value)}
            >
              <option value={0}>Accept</option>
              <option value={1}>Review</option>
              <option value={2}>Decline</option>
            </select>
          </label>
        ))}
        <label className="option">
          <span>
            Review all other new requests
            <p>Off by default. Routine requests are accepted instantly.</p>
          </span>
          <input
            type="checkbox"
            checked={!!r.reviewAll}
            onChange={(e) => change("reviewAll", +e.target.checked)}
          />
        </label>
        <p>
          Rules affect future requests. Missed payments add €25 per new policy
          in collection costs. Confirmed fraud doubles simulated fraud risk.
        </p>
      </section>
      <section className="box">
        <div className="briefHeader">
          <h3>Applications</h3>
          <ShieldCheck size={20} className="good" />
        </div>
        <div className="briefNumbers">
          <div>
            Accepted<strong className="good">{num(d.accepted)}</strong>
          </div>
          <div>
            Declined<strong>{num(d.declined)}</strong>
          </div>
          <div>
            Expired<strong>{num(d.expired)}</strong>
          </div>
        </div>
        <p>
          Policy totals since tracking began, including renewals. Each request
          represents a group of similar customers.
        </p>
        <div className="actions">
          {[false, true].map((h) => (
            <button
              key={String(h)}
              className={history === h ? "primary" : "secondary"}
              onClick={() => {
                show(h);
                setPage(0);
              }}
            >
              {h ? "Recent decisions" : "Review (" + d.pending.length + ")"}
            </button>
          ))}
        </div>
        {!list.length && (
          <p>
            {history
              ? "Decisions appear here when customers apply."
              : "No pending requests. Set a rule to Review to inspect matching applicants."}
          </p>
        )}
        {!history && !!list.length && (
          <p>
            Quotes expire after seven days. Approval starts cover next day,
            prorated until the original renewal date.
          </p>
        )}
        {list.slice(start, start + 5).map((q) => {
          const a = g.agents[q.agent];
          const signals = filters
            .filter((_, i) => flags(a)[i])
            .map((f) => f[1]);
          return (
            <article className="application" key={q.id}>
              <div className="briefHeader">
                <strong>
                  {world.lines[a.line]} · #{a.id + 1}
                </strong>
                <b>
                  {q.count} × {money(q.premium)}/yr
                </b>
              </div>
              <p>
                {city(a.area)} · Age {a.age} · {Math.round(a.value * 100)}% of
                typical value
              </p>
              <p>
                {q.claims} prior claims · {a.missed} missed payments ·{" "}
                {q.verified ? "Confirmed fraud" : "No confirmed fraud"}
              </p>
              <p>
                {pct(q.terms.cover * 100)} cover · {money(q.terms.excess)}{" "}
                deductible
                {q.terms.partner !== undefined && (
                  <b className="via">
                    {" "}
                    · {world.partners[q.terms.partner].name} book
                  </b>
                )}
              </p>
              {history ? (
                <p>
                  <b className={q.decision === "Accepted" ? "good" : "amber"}>
                    {q.decision}
                  </b>{" "}
                  · {q.reason}
                </p>
              ) : (
                <>
                  <p className="amber">
                    {signals.join(" · ") || "Standard"} · {7 - (g.day - q.day)}d
                    left
                  </p>
                  <div className="actions">
                    {[true, false].map((accept) => (
                      <button
                        key={String(accept)}
                        disabled={accept && g.suspended > g.day}
                        className={accept ? "primary" : "danger"}
                        onClick={() =>
                          dispatch({ kind: "decide", id: q.id, accept })
                        }
                      >
                        {accept ? "Accept" : "Decline"}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </article>
          );
        })}
        {list.length > 5 && (
          <div className="actions">
            <button
              className="secondary"
              disabled={!start}
              onClick={() => setPage(start / 5 - 1)}
            >
              Previous
            </button>
            {start + 1}–{Math.min(list.length, start + 5)} of {list.length}
            <button
              className="secondary"
              disabled={start + 5 >= list.length}
              onClick={() => setPage(start / 5 + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
