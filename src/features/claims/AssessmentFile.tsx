import { ArrowRight } from "lucide-react";
import { useState } from "react";
import {
  amountFor,
  defaultRuling,
  evidenceIssues,
  type Ruling,
} from "../../engine/assessment";
import {
  availableQuestions,
  turnLimit,
  turnsLeft,
  type Interview,
} from "../../engine/interviews";
import { caseStreak } from "../../engine/interviewImpact";
import { BillSheet } from "./BillSheet";
import { ExtraTurn } from "./ExtraTurn";
import { StreakNote } from "./StreakNote";
import { interviewDue, world } from "../../engine/model";
import { ModuleTerms } from "../../components/ModuleTerms";
import { dispatch, useGame } from "../../stores/game";
import { money, date, decimal } from "../../lib/format";
import { assessmentReport, Dossier, type DossierTab } from "./Dossier";
import { translator } from "../../lib/i18n";

const tr = translator("claims");

const labels = {
  pay: "Settle under issued terms",
  exclude: "Decline · Outside cover",
  fraud: "Refer · Intentional deception",
};

function Figure({
  label,
  value,
  total = false,
}: {
  label: string;
  value: string;
  total?: boolean;
}) {
  return (
    <div className={total ? "assessmentTotal" : undefined}>
      <dt>{label}</dt> <dd>{value}</dd>
    </div>
  );
}

function EvidenceReview({ file }: { file: Interview }) {
  const d = file.assessment!;
  const ruling = d.signed!;
  const issues = evidenceIssues(file, ruling);
  if (!issues.length) return null;
  const source = (id: string) =>
    tr(
      id === "form"
        ? "Claim form"
        : file.questions.find((q) => q.id === id)!.source,
    );
  return (
    <ul className="evidenceIssues">
      {issues.map((issue, i) => {
        if (issue.kind === "proof")
          return (
            <li key={i}>
              <b>{tr("Proof of value")}</b> ·{" "}
              {tr(
                "The policy required receipts, but you did not collect them.",
              )}
            </li>
          );
        const { line } = issue;
        const label =
          line === undefined ? "Incident finding" : d.lines[line].name;
        const row =
          line !== undefined && d.sheet === "bill"
            ? "#" + (line + 1) + " · "
            : "";
        return (
          <li key={i}>
            <b>
              {row}
              {tr(label)}
            </b>{" "}
            ·{" "}
            {issue.kind === "finding"
              ? tr(
                  "You chose “{0}”. The evidence supports “{1}”.",
                  tr(
                    d.lines[issue.line].options[ruling.lines[issue.line].option]
                      .label,
                  ),
                  tr(
                    d.lines[issue.line].options[d.lines[issue.line].answer]
                      .label,
                  ),
                )
              : tr(
                  d.sheet
                    ? "You decided without “{1}”."
                    : issue.required === "form" ||
                        file.asked.includes(issue.required)
                      ? "You cited “{0}” instead of “{1}”."
                      : "You cited “{0}”. You needed “{1}” but did not collect it.",
                  source(issue.cited),
                  source(issue.required),
                )}
          </li>
        );
      })}
    </ul>
  );
}

export function AssessmentFile({ file: c }: { file: Interview }) {
  const g = useGame(),
    q = c.claim,
    d = c.assessment!;
  const [draft, set] = useState<Ruling>(() => d.signed ?? defaultRuling(d));
  const [tab, showTab] = useState<DossierTab>(
    c.asked.length ? "evidence" : "form",
  );
  const transcript = c.asked.map((id) =>
    c.questions.find((item) => item.id === id)!,
  );
  const remaining = turnsLeft(c);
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
  const paying = r.reason === "pay";
  const items = d.lines.map((line, i) => {
    const finding = r.lines[i];
    const option = line.options[finding.option];
    return {
      name: line.name,
      filed: line.filed,
      eligible: paying ? option.value : 0,
      finding: option.label,
      source: d.sheet ? undefined : evidence(finding.source),
    };
  });
  const accepted = items.reduce((sum, item) => sum + item.eligible, 0);
  const reimbursed = Math.round(accepted * c.terms.cover);
  const eligible =
    result && d.reason === "pay"
      ? d.lines.reduce((sum, line) => sum + line.options[line.answer].value, 0)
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

      {result && (
        <section
          className="coverageReview"
          aria-label={tr("Decision review")}
          data-grade={d.grade}
        >
          <div>
            <small>{tr("Decision review")}</small>
            <h3>
              {tr(q.status)} ·{" "}
              {tr(
                d.grade === "supported"
                  ? "Well investigated"
                  : d.grade === "uncited"
                    ? "Correct outcome, insufficient evidence"
                    : "Incorrect decision",
              )}
            </h3>
            <dl className="assessmentFigures">
              <Figure
                label={tr("Your decision · {0}", tr(labels[r.reason]))}
                value={money(d.initial!)}
              />
              <Figure
                label={tr("Correct decision · {0}", tr(labels[d.reason]))}
                value={money(d.due!)}
              />
            </dl>
            <EvidenceReview file={c} />
            <p>
              {tr(d.cause)}{" "}
              {d.sheet !== "bill" &&
                assessmentReport(
                  c.questions.find((v) => v.id === "value")?.answer ?? "",
                )}
            </p>

            {d.sheet === "bill" && d.reason === "pay" && (
              <ul className="billFindings">
                {["value", "rest", "billing"].flatMap((id) =>
                  c.questions
                    .find((v) => v.id === id)!
                    .answer.split(/ (?=#\d+ · )/)
                    .map((text) => (
                      <li key={text}>{assessmentReport(text)}</li>
                    )),
                )}
              </ul>
            )}
            {d.reason === "pay" && (
              <p>
                {d.lines
                  .map(
                    (line, i) =>
                      (d.sheet === "bill" ? "#" + (i + 1) + " " : "") +
                      tr(line.name) +
                      " " +
                      money(line.options[line.answer].value),
                  )
                  .join(" · ")}
                {eligible > d.due! && (
                  <>
                    <br />
                    {tr(
                      "{0} eligible − {1} under policy terms = {2} owed",
                      money(eligible),
                      money(eligible - d.due!),
                      money(d.due!),
                    )}
                  </>
                )}
              </p>
            )}
          </div>
          <div>
            <small>{tr("Consequences")}</small>
            <dl className="assessmentFigures">
              {!!d.corrected && (
                <Figure
                  label={tr("Additional payment")}
                  value={money(d.corrected)}
                />
              )}
              {d.total! > d.due! && (
                <Figure
                  label={tr("Overpayment")}
                  value={money(d.total! - d.due!)}
                />
              )}
              <Figure
                label={tr("Final payment to customer")}
                value={money(d.total!)}
              />
              <Figure label={tr("Fine")} value={money(result.fine)} />
              {!!result.recovered && (
                <Figure
                  label={tr("Recovered")}
                  value={money(result.recovered)}
                />
              )}

              <Figure
                label={tr("Reputation")}
                value={
                  (d.before !== undefined && d.after !== undefined
                    ? decimal(d.before, 1) + " → " + decimal(d.after, 1) + " · "
                    : "") +
                  (result.reputation > 0 ? "+" : "") +
                  decimal(result.reputation, 1)
                }
              />
              {!!result.effect?.renewal && (
                <Figure
                  label={tr(
                    "{0} renewals for one year",
                    tr(world.lines[q.line]),
                  )}
                  value={tr(
                    "{0} pp",
                    (result.effect.renewal > 0 ? "+" : "") +
                      Math.round(result.effect.renewal * 100),
                  )}
                />
              )}
              {!!result.effect?.detection && (
                <Figure
                  label={tr("Fraud detection for one year")}
                  value={tr(
                    "{0} pp",
                    Math.round(result.effect.detection * 100),
                  )}
                />
              )}
              {result.effect?.scrutiny && (
                <Figure
                  label={tr("Repeat offence · Audit risk for one year")}
                  value={tr("{0} pp", "+10")}
                />
              )}

              <Figure label={tr("Net cost")} value={money(actualCost)} total />
            </dl>
          </div>
        </section>
      )}
      <div className="caseBody">
        <section className="caseIntake">
          <Dossier file={c} transcript={transcript} tab={tab} show={showTab} />
          <aside className="caseClue" aria-label={tr("File context")}>
            <b>{tr(d.public ? "Public dispute" : "Large loss")}</b>
            <p>
              {tr(
                d.public
                  ? "A consumer column is following this case. Up to +6 trust for a supported settlement, −10 on reversal and −12 for a false accusation."
                  : "An independent review can prevent overpayment. The Board fines half of any overturned shortfall.",
              )}
            </p>
          </aside>
          <h3>{tr("Issued policy")}</h3>
          <p>
            {assessmentReport(d.clause)} {tr(c.discrepancy)}
          </p>
          <ModuleTerms x={c.terms} line={q.line} tabular />
          <dl className="assessmentFigures">
            <Figure
              label={tr("Reimbursement")}
              value={Math.round(c.terms.cover * 100) + "%"}
            />
            <Figure label={tr("Incident maximum")} value={money(d.limit)} />
            <Figure
              label={tr("Excess per policy and incident")}
              value={money(c.terms.excess)}
            />
            {c.terms.proof && (
              <Figure label={tr("Proof of value")} value={tr("Required")} />
            )}
          </dl>
          {active && <StreakNote streak={caseStreak(g, c)} />}
        </section>
        <section className="caseDialogue">
          {active && (
            <div className="assessmentQuestions">
              <small>{tr("Interview · Time paused")}</small>
              <h3>{tr("How much should you pay?")}</h3>
              {remaining > 0 ? (
                <>
                  <p>
                    {tr(
                      d.sheet === "bill"
                        ? "Read the bill first. Sums and job numbers cost nothing to check. Spend your turns where the money is."
                        : "Verify the incident and the claimed amount. Each check uses one turn and adds a record to Evidence.",
                    )}
                  </p>
                  {c.terms.proof && !c.asked.includes("proof") && (
                    <p className="amber">
                      {tr(
                        "Save one turn for proof of value if you plan to pay.",
                      )}
                    </p>
                  )}
                  {availableQuestions(c).map((v) => (
                    <button
                      key={v.id}
                      className="caseQuestion"
                      onClick={() => {
                        dispatch({
                          kind: "askClaim",
                          id: q.id,
                          question: v.id,
                        });
                        showTab("evidence");
                      }}
                    >
                      <span>{tr(v.prompt)}</span>
                      <small>{tr(v.source)}</small>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  ))}
                </>
              ) : (
                <p>
                  {tr(
                    "No turns left. Compare the records in Evidence with the issued policy before signing.",
                  )}
                </p>
              )}
            </div>
          )}
          <h3>
            {tr(result ? "Your original settlement" : "Settlement sheet")}
          </h3>
          {active && (
            <p>
              {tr(
                d.sheet === "bill"
                  ? "Choose whether to pay, decline or refer for fraud. For a payout, mark up each line of the bill under V1."
                  : d.sheet === "roofs"
                    ? "Choose whether to pay, decline or refer for fraud. For a payout, apply S4 to each roof."
                    : "Choose whether to pay, decline or refer for fraud. Cite the incident report. For a payout, select each item’s value and evidence before signing.",
              )}
              {c.questions.some((item) => item.source === "Asset register") && (
                <>
                  {" "}
                  {tr(
                    "Use receipts for purchase prices and the asset register for ownership.",
                  )}
                </>
              )}
            </p>
          )}
          <div className="finding findingHead">
            <small>{tr("Incident finding")}</small>
            {!d.sheet && <small>{tr("Evidence")}</small>}
          </div>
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
            {!d.sheet &&
              cite(r.source, "Incident", (source) => set({ ...r, source }))}
          </div>
          {d.sheet && paying && (
            <BillSheet
              assessment={d}
              ruling={r}
              active={active}
              review={!!result && d.reason === "pay"}
              change={(lines) => set({ ...r, lines })}
            />
          )}
          {!d.sheet &&
            d.lines.map((line, i) => {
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
                  <div className="assessmentItem">
                    <b>{tr(line.name)}</b>
                    <span>
                      {tr("Filed")} {money(line.filed)}
                    </span>
                  </div>
                  {paying && (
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
                      {cite(f.source, line.name, (source) =>
                        change({ source }),
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          <div className="caseOutcome">
            <b>{tr("Customer explanation")}</b>
            <p>
              {tr(labels[r.reason])}
              {!d.sheet && <> · {tr(evidence(r.source))}</>}
            </p>
            <table aria-label={tr("Claim breakdown")}>
              <thead>
                <tr>
                  <th scope="col">{tr("Item")}</th>
                  <th scope="col">{tr("Filed")}</th>
                  <th scope="col">{tr("Eligible")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => (
                  <tr key={i}>
                    <th scope="row">
                      {tr(item.name)}
                      {paying && (
                        <span>
                          {tr(item.finding)}
                          {item.source && <> · {tr(item.source)}</>}
                        </span>
                      )}
                    </th>
                    <td>{money(item.filed)}</td>
                    <td>{money(item.eligible)}</td>
                  </tr>
                ))}
              </tbody>
              {items.length > 1 && (
                <tfoot>
                  <tr>
                    <th scope="row">{tr("Total")}</th>
                    <td>{money(c.loss)}</td>
                    <td>{money(accepted)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
            <dl className="assessmentFigures">
              <Figure
                label={tr("Excluded by findings")}
                value={money(c.loss - accepted)}
              />
              {paying && (
                <>
                  <Figure
                    label={tr("After reimbursement")}
                    value={money(reimbursed)}
                  />
                  <Figure
                    label={tr("Reduction for limits and excess")}
                    value={money(reimbursed - amount)}
                  />
                </>
              )}
              <Figure label={tr("Payment")} value={money(amount)} total />
              <Figure label={tr("Handler suggests")} value={money(d.prior)} />
            </dl>
          </div>
          {d.signed && !result && (
            <p>
              {tr("Undisputed amount paid. Independent review due")}{" "}
              {date(c.reviewDay - 1)}.
            </p>
          )}
          {result && (
            <div className="caseOutcome">
              <h3>{tr("Settlement costs")}</h3>
              <dl className="assessmentFigures">
                <Figure label={tr("Owed")} value={money(d.due!)} />
                <Figure
                  label={tr("Original payment")}
                  value={money(d.initial!)}
                />
                <Figure label={tr("Correction")} value={money(d.corrected!)} />
                <Figure label={tr("Paid")} value={money(d.total!)} total />
                <Figure label={tr("Fine")} value={money(result.fine)} />
                <Figure
                  label={tr("Recovered")}
                  value={money(result.recovered)}
                />
                <Figure
                  label={tr("Net cost")}
                  value={money(actualCost)}
                  total
                />
                <Figure
                  label={tr("Handler’s choice after the same review")}
                  value={money(priorCost)}
                />
                <Figure
                  label={tr("Net benefit")}
                  value={money(priorCost - actualCost)}
                  total
                />
                <Figure
                  label={tr("Overpayment prevented")}
                  value={money(d.saved!)}
                />
              </dl>
              <p>
                {tr(
                  "Reinsurance covers entitlement only, so recoveries are unchanged.",
                )}
              </p>
            </div>
          )}
        </section>
      </div>
      {active && (
        <div className="caseDecision">
          <div className="actions">
            <b aria-live="polite">
              {tr("{0} of {1} turns left", remaining, turnLimit(c))}
            </b>
            <ExtraTurn file={c} />
            <button
              className="primary"
              onClick={() => dispatch({ kind: "assess", id: q.id, ruling: r })}
            >
              {paying
                ? tr("Sign decision · Pay {0}", money(amount))
                : tr(
                    r.reason === "exclude"
                      ? "Sign decision · Decline"
                      : "Sign decision · Refer for fraud",
                  )}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
