import { Metrics } from "../../components/Metrics";
import { conditionFee, staffCheckFee } from "../../engine/applicationRisk";
import { CarrierText } from "../../components/Carrier";
import { ModuleTerms } from "../../components/ModuleTerms";
import { useState } from "react";
import { Clock3, Inbox } from "lucide-react";
import { Help } from "../../components/Help";
import { world } from "../../engine/model";
import { operationsPaused } from "../../engine/systems";
import {
  autoConditions,
  filters,
  flags,
  reviewDays,
  readyRequests,
  reviewStart,
  manualThreshold,
  weeklyChecks,
  checksLeft,
  type Request,
} from "../../engine/underwriting";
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
  const ready = readyRequests(g);
  const list = history ? d.recent : ready;
  const backlog = autoConditions(g) ? d.pending.length - ready.length : 0;
  const waiting = d.pending.length - ready.length - backlog;
  const batch = ready.filter((q) => q.reviewDay !== undefined);
  const blocked = g.suspended > g.day || operationsPaused(g);
  const acceptChecked = (id: number) =>
    dispatch({ kind: "decide", id, accept: true, condition: true });
  const help = acceptanceHelp();
  const daysLeft = (q: Request) => reviewDays - (g.day - reviewStart(q));
  const urgent = ready.filter((q) => daysLeft(q) <= 2).length;
  const start = 5 * Math.min(page, Math.max(0, Math.ceil(list.length / 5) - 1));
  const decided = d.accepted + d.declined + d.expired;
  const change = (key: string, value: number) =>
    dispatch({ kind: "rule", key, value });
  return (
    <div className="split intake">
      <section className="box">
        <h3>
          {tr("Acceptance rules")}
          <Help label={tr("acceptance rules")}>
            {tr(
              "Decline takes priority. Applications awaiting review expire after {0} days. Renewals skip manual review.",
              reviewDays,
            )}{" "}
            {tr(
              "Conditions remove the extra risk from each flag. Pay {0} per policy manually or {1} with automatic checks, once at acceptance.",
              money(conditionFee),
              money(staffCheckFee),
            )}{" "}
            {tr(
              "Automatic checks also reduce claim frequency by 10%. Underwriters verify existing conditions again at renewal.",
            )}{" "}
            {tr(
              "Underwriters check the oldest applications that fit their remaining capacity first.",
            )}
          </Help>
        </h3>
        {!g.teams[0].count && (
          <p className="amber">
            {tr(
              "Without an underwriter, flagged applications come to you weekly from {0} policies. Clean applications still pass automatically.",
              grouped(manualThreshold),
            )}
          </p>
        )}
        {!!g.teams[0].count && (
          <label className="option">
            <span>{tr("Apply matching conditions automatically")}</span>
            <input
              type="checkbox"
              checked={!r.skipConditions}
              onChange={(e) => change("skipConditions", +!e.target.checked)}
            />
          </label>
        )}
        <Metrics
          items={[
            [tr("Manual / policy"), money(conditionFee)],
            [tr("Automatic / policy"), money(staffCheckFee)],
            [tr("Frequency with automatic checks"), "−10%"],
            !!g.teams[0].count &&
              !r.skipConditions && [
                tr("Checks left this week"),
                grouped(checksLeft(g)) + " / " + grouped(weeklyChecks(g)),
                checksLeft(g) / weeklyChecks(g),
              ],
          ]}
        />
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
          <b className={urgent ? "bad" : ready.length ? "amber" : ""}>
            {ready.length} {tr("pending")}
          </b>
        </div>
        <Metrics
          items={[
            [tr("Accepted"), grouped(d.accepted), d.accepted / decided],
            [tr("Declined"), grouped(d.declined), d.declined / decided],
            [tr("Expired"), grouped(d.expired), d.expired / decided],
            backlog > 0 && [tr("Awaiting automatic checks"), grouped(backlog)],
          ]}
        />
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
        {!history && waiting > 0 && (
          <p>
            {tr(
              "{0} requests in the next batch, available in {1} days.",
              waiting,
              Math.min(
                ...d.pending
                  .filter((q) => reviewStart(q) > g.day)
                  .map((q) => reviewStart(q) - g.day),
              ),
            )}
          </p>
        )}
        {!history && batch.length > 1 && (
          <button
            className="secondary"
            disabled={blocked}
            onClick={() => batch.forEach((q) => acceptChecked(q.id))}
          >
            {tr(
              "Accept weekly batch with conditions ({0} requests) · {1}",
              batch.length,
              money(batch.reduce((n, q) => n + q.count * conditionFee, 0)),
            )}
          </button>
        )}
        {urgent > 0 && (
          <p className="uwUrgent">
            <Clock3 size={16} />
            {urgent} {tr(urgent === 1 ? "quote expires" : "quotes expire")}{" "}
            {tr("within two days")}
          </p>
        )}
        {!list.length && (history || (!waiting && !backlog)) && (
          <p className="uwEmpty">
            <Inbox size={26} />
            {tr(
              history
                ? "No decisions yet."
                : !g.teams[0].count
                  ? "Flagged applications appear here for approval."
                  : "Set a rule to Review to inspect applications.",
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
                !history && daysLeft(q) <= 2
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
                  · {tr(q.reason)} {q.condition && tr("· Conditions applied")}
                </p>
              ) : (
                <>
                  <p className="uwDeadline">
                    {signals.map((s) => tr(s)).join(" · ") || tr("Standard")}
                    <b>
                      <Clock3 size={14} />
                      {daysLeft(q)} {tr(daysLeft(q) === 1 ? "day" : "days")}{" "}
                      {tr("left")}
                    </b>
                  </p>
                  <div className="actions">
                    {!!signals.length && (
                      <button
                        className="primary"
                        disabled={blocked}
                        onClick={() => acceptChecked(q.id)}
                      >
                        {tr(
                          "Accept with conditions · {0}",
                          money(conditionFee * q.count),
                        )}
                      </button>
                    )}
                    {[true, false].map((accept) => (
                      <button
                        key={String(accept)}
                        disabled={
                          accept &&
                          (g.suspended > g.day ||
                            (!q.renewal && operationsPaused(g)))
                        }
                        className={
                          accept
                            ? signals.length
                              ? "secondary"
                              : "primary"
                            : "danger"
                        }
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
