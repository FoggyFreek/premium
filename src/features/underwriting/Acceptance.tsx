import { CarrierText } from "../../components/Carrier";
import { ModuleTerms } from "../../components/ModuleTerms";
import { useState } from "react";
import { Clock3, Inbox } from "lucide-react";
import { Help } from "../../components/Help";
import { world } from "../../engine/model";
import { operationsPaused } from "../../engine/systems";
import { filters, flags, reviewDays } from "../../engine/underwriting";
import { acceptanceHelp } from "./ruleHelp";
import { useGame, dispatch } from "../../stores/game";
import { city, money, pct, grouped } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("underwriting");

export function Acceptance() {
  const g = useGame(),
    d = g.desk,
    r = g.rules;
  const [history, show] = useState(false);
  const [page, setPage] = useState(0);
  const list = history ? d.recent : d.pending;
  const help = acceptanceHelp(g.p);
  const daysLeft = (day: number) => reviewDays - (g.day - day);
  const urgent = d.pending.filter((q) => daysLeft(q.day) <= 2).length;
  const start = 5 * Math.min(page, Math.max(0, Math.ceil(list.length / 5) - 1));
  const change = (key: string, value: number) =>
    dispatch({ kind: "rule", key, value });
  return (
    <div className="split intake">
      <section className="box">
        <h3>
          {tr("Acceptance rules")}
          <Help label={tr("acceptance rules")}>
            {tr(
              "For future requests, Decline takes priority. Review holds new applications for your decision. They expire after",
            )}{" "}
            {reviewDays}{" "}
            {tr(
              "days. All other requests, including renewals, pass automatically.",
            )}
          </Help>
        </h3>
        {filters.map(([key, title]) => (
          <div className="option uwRule" key={key}>
            <span>
              {tr(title)}
              <Help label={tr(title)}>{tr(help[key])}</Help>
            </span>
            <div className="uwChoices" role="radiogroup" aria-label={tr(title)}>
              {["Accept", "Review", "Decline"].map((choice, value) => (
                <label key={choice}>
                  <input
                    type="radio"
                    name={key}
                    value={value}
                    checked={(r[key] || 0) === value}
                    onChange={() => change(key, value)}
                  />
                  {tr(choice)}
                </label>
              ))}
            </div>
          </div>
        ))}
        <label className="option">
          <span>{tr("Review all other new requests")}</span>
          <input
            type="checkbox"
            checked={!!r.reviewAll}
            onChange={(e) => change("reviewAll", +e.target.checked)}
          />
        </label>
      </section>
      <section className="box">
        <div className="briefHeader">
          <h3>
            {tr("Applications")}
            <Help label={tr("application totals")}>
              {tr(
                "Totals count policies, including renewals, since tracking began. Your decision applies to every customer in the request.",
              )}
            </Help>
          </h3>
          <b className={urgent ? "bad" : d.pending.length ? "amber" : ""}>
            {d.pending.length} {tr("pending")}
          </b>
        </div>
        <div className="briefNumbers">
          <div>
            {tr("Accepted")}
            <strong className="good">{grouped(d.accepted)}</strong>
          </div>
          <div>
            {tr("Declined")}
            <strong>{grouped(d.declined)}</strong>
          </div>
          <div>
            {tr("Expired")}
            <strong>{grouped(d.expired)}</strong>
          </div>
        </div>
        <div
          className="viewSwitch"
          role="group"
          aria-label={tr("Underwriting view")}
        >
          {[false, true].map((h) => (
            <button
              key={String(h)}
              aria-pressed={history === h}
              onClick={() => {
                show(h);
                setPage(0);
              }}
            >
              {tr(h ? "Recent decisions" : "Review queue")}
            </button>
          ))}
        </div>
        {urgent > 0 && (
          <p className="uwUrgent">
            <Clock3 size={16} />
            {urgent} {tr(urgent === 1 ? "quote expires" : "quotes expire")}{" "}
            {tr("within two days")}
          </p>
        )}
        {!list.length && (
          <p className="uwEmpty">
            <Inbox size={26} />
            {tr(
              history
                ? "No decisions yet."
                : "Queue empty. Set a rule to Review to inspect matching applications here.",
            )}
          </p>
        )}
        {!history && !!list.length && (
          <p>
            {tr(
              "Quotes expire after seven days. Approval starts cover next day, prorated until the original renewal date.",
            )}
          </p>
        )}
        {list.slice(start, start + 5).map((q) => {
          const a = g.agents[q.agent];
          const signals = filters
            .filter((_, i) => flags(a)[i])
            .map((f) => f[1]);
          return (
            <article
              className={
                !history && daysLeft(q.day) <= 2
                  ? "application expiring"
                  : "application"
              }
              key={q.id}
            >
              <div className="briefHeader">
                <strong>
                  {tr(world.lines[a.line])} · #{a.id + 1}
                </strong>
                <b>
                  {q.count} × {money(q.premium)}
                  {tr("/yr")}
                </b>
              </div>
              <p>
                {city(a.area)} {tr("· Age")} {a.age} ·{" "}
                {Math.round(a.value * 100)}
                {tr("% of typical value")}
              </p>
              <p>
                {q.claims} {tr("prior claims ·")} {a.missed}{" "}
                {tr("missed payments ·")}{" "}
                {tr(q.verified ? "Confirmed fraud" : "No confirmed fraud")}
              </p>
              <p>
                {pct(q.terms.cover * 100)} {tr("cover ·")}{" "}
                {money(q.terms.excess)} {tr("deductible")}
                {q.terms.partner !== undefined && (
                  <b className="via">
                    {" "}
                    ·{" "}
                    <CarrierText>
                      {world.partners[q.terms.partner].name}
                    </CarrierText>{" "}
                    {tr("book")}
                  </b>
                )}
              </p>
              <ModuleTerms x={q.terms} line={a.line} />
              {history ? (
                <p>
                  <b className={q.decision === "Accepted" ? "good" : "amber"}>
                    {tr(q.decision)}
                  </b>{" "}
                  · {tr(q.reason)}
                </p>
              ) : (
                <>
                  <p className="uwDeadline">
                    {tr(signals.join(" · ") || "Standard")}
                    <b>
                      <Clock3 size={14} />
                      {daysLeft(q.day)}{" "}
                      {tr(daysLeft(q.day) === 1 ? "day" : "days")} {tr("left")}
                    </b>
                  </p>
                  <div className="actions">
                    {[true, false].map((accept) => (
                      <button
                        key={String(accept)}
                        disabled={
                          accept &&
                          (g.suspended > g.day ||
                            (!q.renewal && operationsPaused(g)))
                        }
                        className={accept ? "primary" : "danger"}
                        onClick={() =>
                          dispatch({ kind: "decide", id: q.id, accept })
                        }
                      >
                        {tr(accept ? "Accept" : "Decline")}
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
              {tr("Previous")}
            </button>
            {start + 1}–{Math.min(list.length, start + 5)} {tr("of")}{" "}
            {list.length}
            <button
              className="secondary"
              disabled={start + 5 >= list.length}
              onClick={() => setPage(start / 5 + 1)}
            >
              {tr("Next")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
