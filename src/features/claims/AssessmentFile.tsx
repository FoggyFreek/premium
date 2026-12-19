import { useState } from "react";
import {
  amountFor,
  defaultRuling,
  solution,
  type Ruling,
} from "../../engine/assessment";
import {
  availableQuestions,
  questionLimit,
  type Interview,
} from "../../engine/interviews";
import { interviewDue, world } from "../../engine/model";
import { ModuleTerms } from "../../components/ModuleTerms";
import { dispatch, useGame } from "../../stores/game";
import { money, date, decimal } from "../../lib/format";
import { getLanguage, translator } from "../../lib/i18n";

const tr = translator("claims");

// Saved assessments include the original quote in euros. Keep it intact
// in the simulation and format it here, including multi-roof surveys.
function report(text: string) {
  if (getLanguage() === "en") return text;
  return text
    .split(/ (?=#\d+ · )/)
    .map((part) => {
      const formatted = part.replace(
        /€(\d+(?:,\d{3})*)/g,
        (_, digits: string) => money(Number(digits.replaceAll(",", ""))),
      );
      const roof = formatted.match(/^(#\d+ · )(.*)$/);
      return roof ? roof[1] + tr(roof[2]) : tr(formatted);
    })
    .join(" ");
}

const labels = {
  pay: "Settle under issued terms",
  exclude: "Decline · Outside cover",
  fraud: "Refer · Intentional deception",
};
export function AssessmentFile({ file: c }: { file: Interview }) {
  const g = useGame(),
    q = c.claim,
    d = c.assessment!;
  const [draft, set] = useState<Ruling>(() => d.signed ?? defaultRuling(d));
  const r = d.signed ?? draft;
  const active = !d.signed && interviewDue(g),
    result = c.result;
  // Both choices correct any shortfall at review. The treaty responds to
  // entitlement only, so voluntary overpayments and fines stay with us.
  const priorCost = result
    ? Math.max(d.prior, d.due!) +
      (c.appeal ? Math.round(Math.max(0, d.due! - d.prior) / 2) : 0) -
      result.recovered
    : 0;
  const actualCost = result ? d.total! + result.fine - result.recovered : 0;
  const amount = amountFor(c.terms, d, r);
  const sources = [
    { id: "form", source: "Claim form" },
    ...c.questions.filter((v) => c.asked.includes(v.id)),
  ];
  const cite = (value: string, label: string, change: (s: string) => void) => (
    <select
      aria-label={tr("{0} evidence", tr(label))}
      disabled={!active}
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      {sources.map((s) => (
        <option key={s.id} value={s.id}>
          {tr(s.source)}
        </option>
      ))}
    </select>
  );
  const evidence = (id: string) => sources.find((s) => s.id === id)?.source;
  const explanation =
    r.reason === "pay"
      ? d.lines
          .map(
            (l, i) =>
              tr(l.name) +
              " · " +
              tr(l.options[r.lines[i].option].label) +
              " (" +
              money(l.options[r.lines[i].option].value) +
              ", " +
              tr(evidence(r.lines[i].source)) +
              ")",
          )
          .join(" · ")
      : tr(labels[r.reason]);
  const accepted =
    r.reason === "pay"
      ? d.lines.reduce(
          (sum, row, i) => sum + row.options[r.lines[i].option].value,
          0,
        )
      : 0;
  return (
    <article className="caseFile assessment">
      <header className="caseHead">
        <div>
          <small>
            {tr(world.lines[q.line])} · #{q.id} · {tr(c.town)} ·{" "}
            {date(q.day - 1)}
          </small>
          <h2>{tr(c.title)}</h2>
        </div>
        <div>
          <small>{tr("Filed")}</small>
          <h2>{money(c.loss)}</h2>
        </div>
      </header>
      <div className="caseBody">
        <section className="caseIntake">
          <h3>{tr("Issued policy")}</h3>
          <ModuleTerms x={c.terms} line={q.line} />
          <p>
            {report(d.clause)} {tr(c.discrepancy)}
          </p>
          <p>
            {Math.round(c.terms.cover * 100)}
            {tr("% reimbursement ·")} {money(c.terms.excess)}{" "}
            {tr("excess per policy and incident")}
            {tr(c.terms.proof ? " · Proof required" : "")}
          </p>
          <h3>{tr("Claim form")}</h3>
          <p>“{tr(c.statement)}”</p>
          <h3>
            {tr("Evidence ·")} {questionLimit - c.asked.length}{" "}
            {tr(
              questionLimit - c.asked.length === 1 ? "turn left" : "turns left",
            )}
          </h3>
          {c.asked.map((id) => {
            const m = c.questions.find((v) => v.id === id)!;
            return (
              <p key={id}>
                <b className="good">{tr(m.source)}</b> · {report(m.answer)}
              </p>
            );
          })}
          {active &&
            availableQuestions(c).map((v) => (
              <button
                key={v.id}
                className="secondary small"
                onClick={() =>
                  dispatch({ kind: "askClaim", id: q.id, question: v.id })
                }
              >
                {tr(v.prompt)}
              </button>
            ))}
        </section>
        <section className="caseDialogue">
          <h3>
            {tr(d.public ? "Public dispute" : "Large loss")}{" "}
            {tr("· Handler suggests")} {money(d.prior)}
          </h3>
          <p className="amber">
            {tr(
              d.public
                ? "A consumer column is following this case. Up to +6 trust for a supported settlement, −10 on reversal and −12 for a false accusation."
                : "An independent review can prevent overpayment. The Board fines half of any overturned shortfall.",
            )}
          </p>
          <h3>{tr("Settlement sheet")}</h3>
          {active && (
            <p>
              {tr(
                "Cite the incident report for the cause. Choose a record beside each item to support your valuation. Receipts establish purchase prices. Ownership needs a separate check.",
              )}
            </p>
          )}
          <div className="finding">
            <select
              aria-label={tr("Incident finding")}
              value={r.reason}
              disabled={!active}
              onChange={(e) =>
                set({ ...r, reason: e.target.value as Ruling["reason"] })
              }
            >
              {Object.entries(labels).map(([v, label]) => (
                <option key={v} value={v}>
                  {tr(label)}
                </option>
              ))}
            </select>
            {cite(r.source, "Incident", (source) => set({ ...r, source }))}
          </div>
          {d.lines.map((line, i) => {
            const f = r.lines[i];
            const change = (patch: Partial<typeof f>) =>
              set({
                ...r,
                lines: r.lines.map((v, j) =>
                  i === j ? { ...v, ...patch } : v,
                ),
              });
            return (
              <div key={line.name}>
                <b>
                  {tr(line.name)} · {money(line.filed)}
                </b>
                {r.reason === "pay" && (
                  <div className="finding">
                    <select
                      aria-label={tr("{0} finding", tr(line.name))}
                      disabled={!active}
                      value={f.option}
                      onChange={(e) => change({ option: +e.target.value })}
                    >
                      {line.options.map((o, j) => (
                        <option key={j} value={j}>
                          {tr(o.label)} · {money(o.value)}
                        </option>
                      ))}
                    </select>
                    {cite(f.source, line.name, (source) => change({ source }))}
                  </div>
                )}
              </div>
            );
          })}
          <div className="caseOutcome">
            <b>{tr("Customer explanation")}</b>
            <p>
              {tr(labels[r.reason])} · {tr(evidence(r.source))}
            </p>
            {r.reason === "pay" && <p>{explanation}</p>}
            <p>
              {tr("Filed")} {money(c.loss)} {tr("· Eligible")} {money(accepted)}{" "}
              {tr("· Removed by item or incident findings")}{" "}
              {money(c.loss - accepted)}
            </p>
            {r.reason === "pay" && (
              <p>
                {tr("After reimbursement")} {money(accepted * c.terms.cover)}{" "}
                {tr("· Limits and excess reduce payment by")}{" "}
                {money(Math.round(accepted * c.terms.cover) - amount)}
              </p>
            )}
            <p>
              {r.reason === "pay" && (
                <>
                  {tr("Incident maximum")} {money(d.limit)} {tr("· Excess")}{" "}
                  {money(c.terms.excess)} ·{" "}
                </>
              )}
              {tr("Payment")} <b>{money(amount)}</b>
            </p>
          </div>
          {active && (
            <button
              className="primary"
              onClick={() => dispatch({ kind: "assess", id: q.id, ruling: r })}
            >
              {tr("Sign decision · Pay")} {money(amount)}
            </button>
          )}
          {d.signed && !result && (
            <p>
              {tr("Undisputed amount paid. Independent review due")}{" "}
              {date(c.reviewDay - 1)}.
            </p>
          )}
          {result && (
            <div className="caseOutcome">
              <h3>
                {tr(q.status)} ·{" "}
                {tr(
                  d.grade === "supported"
                    ? "Well investigated"
                    : d.grade === "uncited"
                      ? "Check the evidence"
                      : "Incorrect decision",
                )}
              </h3>
              <p>
                {tr(d.cause)}{" "}
                {report(
                  c.questions.find((v) => v.id === "value")?.answer ?? "",
                )}
              </p>
              <p>
                {tr(labels[solution(d).reason])} {tr("· Owed")} {money(d.due!)}{" "}
                {tr("· Paid")} {money(d.total!)} {tr("· Fine")}{" "}
                {money(result.fine)}
              </p>
              <p>
                {tr("Original payment")} {money(d.initial!)}{" "}
                {tr("· Correction")} {money(d.corrected!)} {tr("· Net cost")}{" "}
                {money(actualCost)}
              </p>
              <p>
                {tr("Handler’s choice after the same review")}{" "}
                {money(priorCost)} {tr("· Net benefit")}{" "}
                {money(priorCost - actualCost)}
                {tr(
                  ". Reinsurance covers entitlement only, so recoveries are unchanged.",
                )}
              </p>
              <p>
                {tr("Overpayment prevented")} {money(d.saved!)}{" "}
                {tr("· Recovered")} {money(result.recovered)}{" "}
                {tr("· Reputation")} {result.reputation > 0 ? "+" : ""}
                {decimal(result.reputation, 1)} (
                {d.before !== undefined && decimal(d.before, 1)} →{" "}
                {d.after !== undefined && decimal(d.after, 1)})
              </p>
              {!!result.effect?.renewal && (
                <p>
                  {tr(world.lines[q.line])} {tr("renewals")}{" "}
                  {result.effect.renewal > 0 ? "+" : ""}
                  {Math.round(result.effect.renewal * 100)}{" "}
                  {tr("pp for one year")}
                </p>
              )}
              {!!result.effect?.detection && (
                <p>
                  {tr("Fraud detection")}{" "}
                  {Math.round(result.effect.detection * 100)}{" "}
                  {tr("pp for one year")}
                </p>
              )}
              {result.effect?.scrutiny && (
                <p>{tr("Repeat offence · Audit risk +10 pp for one year")}</p>
              )}
            </div>
          )}
        </section>
      </div>
    </article>
  );
}
