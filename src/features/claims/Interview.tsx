import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CircleCheck,
  CircleX,
  Dices,
  FileWarning,
  FileSearch,
  FolderOpen,
  Scale,
  Search,
} from "lucide-react";
import { claimDetection, interviewDue, world } from "../../engine/model";
import { auditChance } from "../../engine/audit";
import { renewalPreview } from "../../engine/underwriting";
import {
  caseJudgement,
  caseRates,
  caseModifier,
  type CaseEffect,
  type Judgement,
} from "../../engine/interviewImpact";
import { activeMeasures, segments } from "../../engine/risk";
import { Dossier } from "./Dossier";
import {
  availableQuestions,
  boardFine,
  evidenceLabel,
  questionLimit,
  refusalReasons,
  type Interview,
  type Question,
} from "../../engine/interviews";
import { date, money, pct, scoreMoney } from "../../lib/format";
import {
  dispatch,
  closeInterviewFile,
  interviewFocus,
  reviewInterview,
  useGame,
} from "../../stores/game";

const grades = {
  supported: "Well investigated",
  guess: "Lucky guess",
  missingProof: "Missing proof",
  uncited: "Evidence not cited",
  wrong: "Incorrect decision",
};

function decisionLabel({ grade }: Judgement) {
  return grade === "wrong"
    ? grades.wrong
    : "Correct decision · " + grades[grade];
}

function Verdict({
  file: c,
  judgement,
}: {
  file: Interview;
  judgement: Judgement;
}) {
  const { grade } = judgement;
  const Icon = {
    supported: CircleCheck,
    guess: Dices,
    missingProof: FileWarning,
    uncited: FileWarning,
    wrong: CircleX,
  }[grade];
  const outcome = c.refusal
    ? c.claim.fraud
      ? "Fraud prevented"
      : "Wrongful refusal"
    : c.claim.fraud
      ? "Fraud paid"
      : "Genuine claim paid";
  const reason = {
    wrong: c.refusal
      ? "The loss was covered. You should have granted the claim."
      : "The claim was fraudulent. You should have refused it.",
    guess:
      "You reached the right decision without independently checking the incident.",
    missingProof:
      "You checked the incident but paid without the required receipt or valuation.",
    uncited:
      "You checked the incident but didn’t cite the record in your refusal.",
    supported: c.refusal
      ? "You cited the independent record that contradicted the claim."
      : c.terms.proof
        ? "You verified the incident and collected the required proof of value."
        : "You verified the incident against an independent record.",
  }[grade];
  return (
    <section
      className={"caseVerdict " + grade}
      role="status"
      aria-label="Decision review"
    >
      <Icon size={28} aria-hidden="true" />
      <div>
        <h3>
          {grade === "wrong" ? "Incorrect decision" : "Correct decision"} ·{" "}
          {outcome}
        </h3>
        <p>
          {grade !== "wrong" && <b>{grades[grade]} · </b>}
          {reason}
        </p>
        {c.conclusion && <p>{c.conclusion}</p>}
      </div>
    </section>
  );
}

export function InterviewNotice() {
  const g = useGame(),
    c = g.interviews?.[0];
  if (
    !c ||
    g.ending ||
    (!interviewDue(g) && !(c.refusal && c.result?.day === g.day))
  )
    return null;
  const q = c.claim,
    judgement = caseJudgement(c);
  return (
    <div className="caseNotice" role="status">
      {c.result ? <Scale size={20} /> : <FileSearch size={20} />}
      <div>
        <strong>
          {judgement ? decisionLabel(judgement) : "Claim interview"} · #{q.id}
        </strong>
        <p>
          {judgement && q.status + " · "}
          {world.lines[q.line]} · {c.town} · {money(q.amount)}
          {c.result?.fine ? " · " + money(c.result.fine) + " fine" : ""}
        </p>
      </div>
      <button className="primary" onClick={() => reviewInterview(q.id)}>
        {c.result ? "Read finding" : "Review claim"} <ArrowRight size={15} />
      </button>
    </div>
  );
}

function CaseStakes({ line, proof }: { line: number; proof: boolean }) {
  const g = useGame();
  const { verified, refused, overturned, detection, scrutiny } = caseRates;
  const renewals = renewalPreview(g, line, [0, verified, refused, overturned]);
  const detect = claimDetection(g, line);
  const repeat = caseModifier(g, "scrutiny") > 0;
  const change = (before: number, after: number) => (
    <strong>
      {pct(before * 100)} → {pct(after * 100)}
    </strong>
  );
  return (
    <details className="caseStakes">
      <summary>How could this decision affect your company?</summary>
      <p>
        Effects last 365 days after the case closes. Each pair shows your
        current chance → estimated chance with that effect alone.
      </p>
      <h4>Customer renewals · {world.lines[line]}</h4>
      <p>
        Each customer’s chance of renewing changes, including those insured
        through partners.
        {renewals
          ? " Figures show the average for eligible direct policies at today’s prices."
          : " No eligible direct policies to estimate today."}
      </p>
      <p>
        Verify the incident against an independent record
        {proof && " and collect proof of value"} before paying a genuine claim
        (+2 percentage points) {renewals && change(renewals[0], renewals[1])}
      </p>
      <p>
        Refuse a genuine claim (−4 percentage points){" "}
        {renewals && change(renewals[0], renewals[2])}
      </p>
      <p>
        If the Board overturns that refusal (−8 percentage points instead){" "}
        {renewals && change(renewals[0], renewals[3])}
      </p>
      <h4>Automatic fraud checks · {world.lines[line]}</h4>
      <p>
        Chance your team flags a future fraudulent claim on this product.
        Partners use their own checks.
      </p>
      <p>
        Refuse fraud and cite the record you checked (+6 percentage points){" "}
        {change(detect, claimDetection(g, line, detection))}
      </p>
      <p>
        Pay a fraudulent claim (−6 percentage points){" "}
        {change(detect, claimDetection(g, line, -detection))}
      </p>
      <h4>Monthly audit chance · Entire company</h4>
      <p>
        Two wrongful refusals across any products within two years raise the
        chance of an audit each eligible month by 10 percentage points.{" "}
        {repeat ? (
          <>
            Already in effect at {pct(auditChance(g) * 100)}. Another refusal
            can extend it.
          </>
        ) : (
          change(auditChance(g), auditChance(g, scrutiny))
        )}
      </p>
    </details>
  );
}

function Effect({ effect: e }: { effect: CaseEffect }) {
  const points = Math.round(100 * (e.renewal || e.detection));
  if (!points) return <>No renewal or fraud detection bonus earned.</>;
  return (
    <>
      {e.renewal
        ? "Customer renewal chance"
        : "Chance of automatically flagging fraud"}{" "}
      <b className={points > 0 ? "good" : "bad"}>
        {points > 0 ? "+" : ""}
        {points} percentage points
      </b>
      {e.scrutiny &&
        " · Repeat wrongful refusal raises monthly company audit risk by 10 percentage points"}{" "}
      through {date(e.until - 2)}
    </>
  );
}

function Finding({
  file: c,
  judgement,
}: {
  file: Interview;
  judgement: Judgement;
}) {
  const q = c.claim,
    r = c.result!;
  const { checked } = judgement;
  const decisive =
    checked ??
    c.questions.find((x) => x.after && c.asked.includes(x.after)) ??
    c.questions.find((x) => x.after)!;
  const proof = c.questions.find((x) => x.id === "proof")!;
  return (
    <section className="caseFinding">
      <small>
        {r.fine ? "Valdoria Disputes Board" : "File closed"} · {date(r.day - 1)}
      </small>
      <h3>
        {q.status} · {q.fraud || "Genuine loss"}
      </h3>
      {c.refusal && !r.fine && !q.fraud && (
        <p>
          The customer did not appeal. The refusal still resulted in a
          complaint.
        </p>
      )}
      {r.fine > 0 && (
        <p>
          {c.refusal?.citation === "proof"
            ? "The customer has now provided the proof your policy requires."
            : "The independent records resolve the discrepancy in the customer’s favour."}{" "}
          The Board orders full payment and a fine.
        </p>
      )}
      {c.terms.proof && !q.fraud && !c.asked.includes("proof") && (
        <p>
          <b>Missing from your file</b> · {proof.answer}
        </p>
      )}
      {c.conclusion && !checked && !c.asked.includes(decisive.after!) && (
        <p>
          <b>Customer</b> ·{" "}
          {c.questions.find((x) => x.id === decisive.after)?.answer}
        </p>
      )}
      {!checked && (
        <p>
          <b>Missed lead · {decisive.source}</b> <Answer item={decisive} />
        </p>
      )}
      {checked && judgement.grade === "uncited" && (
        <p>
          Choose “{evidenceLabel(c, checked.source)}” when sending the refusal
          to get credit for that check.
        </p>
      )}
      {!checked && c.asked.includes(decisive.after!) && (
        <p>
          Follow up with “{decisive.prompt}” to check the customer’s answer.
        </p>
      )}
      {!checked && !c.asked.includes(decisive.after!) && (
        <p>
          Ask “{c.questions.find((x) => x.id === decisive.after)?.prompt}” to
          unlock this check.
        </p>
      )}
      {r.effect && (
        <p className="caseOutcome">
          <Effect effect={r.effect} />
        </p>
      )}
      <div className="caseTotals">
        {c.refusal && q.fraud && (
          <b className="good">Payout prevented {money(q.amount)}</b>
        )}
        <b>Paid {money(q.paid ?? 0)}</b>
        {r.recovered > 0 && <span>Recovered {scoreMoney(r.recovered)}</span>}
        {r.fine > 0 && <b className="bad">Fine {money(r.fine)}</b>}
        <span>
          Net outflow {scoreMoney((q.paid ?? 0) + r.fine - r.recovered)}
        </span>
        <span>
          Reputation {r.reputation > 0 ? "+" : ""}
          {+r.reputation.toFixed(3)}
        </span>
      </div>
    </section>
  );
}

function Answer({ item }: { item: Question }) {
  let rest = item.answer;
  const phrases = item.references?.map((value, index) => {
    const at = rest.indexOf(value);
    if (at < 0) return null;
    const text = rest.slice(0, at);
    rest = rest.slice(at + value.length);
    return (
      <span key={index}>
        {text}
        <mark>{value}</mark>
      </span>
    );
  });
  return (
    <>
      {phrases}
      {rest}
    </>
  );
}

function InterviewFile({ file: c }: { file: Interview }) {
  const g = useGame(),
    q = c.claim,
    x = c.terms,
    id = q.id;
  const [choice, choose] = useState<"grant" | "reject">(),
    [citation, cite] = useState("");
  const ref = useRef<HTMLElement>(null);
  const transcript = c.asked.map((key) =>
    c.questions.find((item) => item.id === key)!,
  );
  const documents = transcript.filter(
    (item) => item.after || item.id === "proof",
  );
  const [evidence, showEvidence] = useState(documents.length > 0);
  const active = !c.refusal && !c.result && !g.ending;
  const judgement = caseJudgement(c);
  const options = refusalReasons(c);
  const remaining = questionLimit - c.asked.length;
  const extra = activeMeasures(x, q.line, c.segment).filter((m) => !m.flag);
  useEffect(() => {
    if (active || interviewFocus === id)
      ref.current?.scrollIntoView?.({ block: "start" });
  }, [id, active, interviewFocus, c.result]);
  return (
    <article
      className="caseFile"
      ref={ref}
      aria-label={"Claim interview #" + id}
    >
      <div className="caseHead">
        <div>
          <small>
            Claim #{id} · {date(q.day - 1)} · {c.town}
          </small>
          <h2>{c.title}</h2>
        </div>
        <div>
          <small>Claim amount</small>
          <h2>{money(q.amount)}</h2>
        </div>
      </div>
      {judgement && <Verdict file={c} judgement={judgement} />}
      <div
        className={
          "caseBody" + (evidence && active && !remaining ? " caseCompare" : "")
        }
      >
        <div className="caseIntake">
          <Dossier
            file={c}
            documents={documents}
            evidence={evidence}
            show={showEvidence}
          />
          <div className="caseTerms">
            <small>Issued cover · {world.lines[q.line]}</small>
            <p>
              {segments[q.line][c.segment]} ·{" "}
              {q.partner === undefined
                ? "Own book"
                : world.partners[q.partner].name}{" "}
              {(!c.conclusion || c.result) &&
                (c.screened
                  ? " · Risk " + q.score + "/100"
                  : " · Screening offline")}
            </p>
            {c.event && <p className="amber">{c.event}</p>}
            <p>
              {scoreMoney(c.loss)} × {Math.round(x.cover * 100)}% −{" "}
              {money(x.excess)} deductible
            </p>
            <p>
              {x.proof
                ? "Receipt or valuation report required to confirm the amount."
                : "No proof of value required."}{" "}
              {x.frame && "Frame registration required."}{" "}
              {x.wait && "Waiting period served."}
            </p>
            <details>
              <summary>Policy details</summary>
              <p>
                Customer since {date(Math.max(0, c.joined - 1))} · Current term
                from {date(Math.max(0, c.renewed - 1))}
              </p>
              {extra.map((m) => (
                <p key={m.id}>{m.name}</p>
              ))}
            </details>
            {active && c.conclusion && (
              <CaseStakes line={q.line} proof={x.proof} />
            )}
          </div>
        </div>
        <div className="caseDialogue">
          {judgement && <Finding file={c} judgement={judgement} />}
          <small>
            {active ? "Interview · Time paused" : "Interview record"}
          </small>
          <div role="log" aria-label="Interview transcript" aria-live="polite">
            {transcript.map((item) => {
              return (
                <div className="caseReply" key={item.id}>
                  <b>{item.prompt}</b>
                  <p>
                    <strong>{item.source}</strong> · <Answer item={item} />
                  </p>
                </div>
              );
            })}
          </div>
          {active && (
            <>
              {c.lead && <p className="good">Investigator · {c.lead}</p>}
              <p>
                {remaining ? (
                  <>
                    Ask a question, then follow up to check the answer against a
                    record. Each costs one turn. Reopen documents for free.
                    {x.proof &&
                      !c.asked.includes("proof") &&
                      " Save one turn for proof of value if you plan to pay."}
                  </>
                ) : (
                  "Compare the answers with the evidence before deciding."
                )}
              </p>
              {availableQuestions(c).map((item) => (
                <button
                  className={"caseQuestion" + (item.after ? " follow" : "")}
                  key={item.id}
                  disabled={!!choice}
                  onClick={() => {
                    dispatch({ kind: "askClaim", id, question: item.id });
                    if (item.after || item.id === "proof") showEvidence(true);
                  }}
                >
                  <span>
                    {item.after && <small>Follow up · {item.source}</small>}
                    {item.id === "proof" && (
                      <small>
                        {x.proof ? "Required proof of value" : "Proof of value"}
                      </small>
                    )}
                    {item.prompt}
                  </span>
                  {item.after ? <Search size={16} /> : <ArrowRight size={16} />}
                </button>
              ))}
            </>
          )}
          {c.refusal && (
            <p>
              <b>Your refusal</b> · {c.refusal.reason}
            </p>
          )}
          {c.refusal && !c.result && !g.ending && (
            <p>
              Review window open. The full reserve remains in place for 14–21
              days. Resume time to continue.
            </p>
          )}
          {g.ending && !c.result && (
            <p>Company closed with this claim outstanding.</p>
          )}
        </div>
      </div>
      {active && (
        <div className="caseDecision">
          {choice === "reject" && (
            <>
              <label>
                Reason for refusal
                <select
                  aria-label="Reason for refusal"
                  value={citation}
                  onChange={(e) => cite(e.target.value)}
                >
                  <option value="">Select evidence…</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                The customer can appeal within 14–21 days. An overturned refusal
                costs {money(q.amount)} plus a {money(boardFine(q))} fine and
                reputation damage.
                {c.conclusion &&
                  " A wrongful refusal makes customers on this product less likely to renew for a year."}
              </p>
            </>
          )}
          {choice === "grant" && (
            <p>
              Pay {money(q.amount)} now and close this claim? This decision is
              final.
              {c.conclusion &&
                " Paying a fraudulent claim makes your automatic checks less likely to flag fraud on this product for a year."}
            </p>
          )}
          <div className="actions">
            {choice ? (
              <>
                <button
                  className="secondary"
                  onClick={() => {
                    choose(undefined);
                    cite("");
                  }}
                >
                  Back
                </button>
                <button
                  className={choice === "grant" ? "primary" : "danger"}
                  disabled={choice === "reject" && !citation}
                  onClick={() =>
                    dispatch({
                      kind: "decideClaim",
                      id,
                      verdict: choice,
                      ...(choice === "reject" && { citation }),
                    })
                  }
                >
                  {choice === "grant" ? "Confirm grant" : "Send refusal"}
                </button>
              </>
            ) : (
              <>
                <b aria-live="polite">
                  {remaining} of {questionLimit} left
                </b>
                <button className="danger" onClick={() => choose("reject")}>
                  Reject
                </button>
                <button className="primary" onClick={() => choose("grant")}>
                  Grant {money(q.amount)}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export function InterviewDesk() {
  const g = useGame(),
    files = g.interviews;
  if (!files?.length) return null;
  const latest = files[0];
  const file = files.find((c) => c.claim.id === interviewFocus) ?? latest;
  const due = interviewDue(g);
  const expanded = due || interviewFocus !== undefined;
  const effects = files.filter(
    (c) =>
      (!expanded || file !== c) &&
      c.result?.effect &&
      c.result.effect.until > g.day &&
      (c.result.effect.renewal || c.result.effect.detection),
  );
  return (
    <div className="caseDesk">
      {due && file !== latest && <InterviewNotice />}
      {(!due || file !== latest) && (
        <div className="casePicker">
          <FolderOpen size={18} />
          <b>Interview files</b>
          <select
            aria-label="Interview files"
            value={file.claim.id}
            onChange={(e) => reviewInterview(Number(e.target.value))}
          >
            {files.map((c) => (
              <option key={c.claim.id} value={c.claim.id}>
                #{c.claim.id} · {c.title} ·{" "}
                {c.result
                  ? decisionLabel(caseJudgement(c)!) + " · " + c.claim.status
                  : c.refusal
                    ? "Under review"
                    : "Decision due"}
              </option>
            ))}
          </select>
          <button
            className="secondary"
            aria-expanded={expanded}
            onClick={() =>
              expanded ? closeInterviewFile() : reviewInterview(file.claim.id)
            }
          >
            {expanded ? "Close file" : "Open file"}
          </button>
        </div>
      )}
      {expanded && <InterviewFile key={file.claim.id} file={file} />}
      {effects.length > 0 && (
        <div className="caseEffects">
          <small>Active claim decisions</small>
          {effects.map((c) => (
            <p key={c.claim.id}>
              <button onClick={() => reviewInterview(c.claim.id)}>
                #{c.claim.id} · {world.lines[c.claim.line]}
              </button>
              {" · "}
              <Effect effect={c.result!.effect!} />
            </p>
          ))}
          {effects.some((c) => c.result?.effect?.scrutiny) && (
            <p>Overlapping audit penalties do not stack.</p>
          )}
        </div>
      )}
    </div>
  );
}
