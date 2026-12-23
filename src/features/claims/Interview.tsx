import { AssessmentFile } from "./AssessmentFile";
import { Box } from "../../components/Box";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  X,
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
  caseStreak,
  decisiveCheck,
  streakBonus,
  type CaseEffect,
  type Judgement,
} from "../../engine/interviewImpact";
import { Screen } from "../../lib/screens";
import { Dossier, FileNote, type DossierTab } from "./Dossier";
import {
  availableQuestions,
  boardFine,
  evidenceLabel,
  refusalReasons,
  turnLimit,
  turnsLeft,
  unlocked,
  type Interview,
  type Question,
} from "../../engine/interviews";
import { date, money, pct, scoreMoney, grouped } from "../../lib/format";
import {
  dispatch,
  go,
  closeInterviewFile,
  interviewFocus,
  reviewInterview,
  useGame,
} from "../../stores/game";
import { translator } from "../../lib/i18n";
import { ExtraTurn } from "./ExtraTurn";
import { StreakNote } from "./StreakNote";

const tr = translator("claims");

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
      aria-label={tr("Decision review")}
    >
      <Icon size={28} aria-hidden="true" />
      <div>
        <h3>
          {tr(grade === "wrong" ? "Incorrect decision" : "Correct decision")} ·{" "}
          {tr(outcome)}
        </h3>
        <p>
          {grade !== "wrong" && <b>{tr(grades[grade])} · </b>}
          {tr(reason)}
        </p>
        {c.conclusion && <p>{tr(c.conclusion)}</p>}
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
          {tr(judgement ? decisionLabel(judgement) : "Claim interview")} · #
          {q.id}
        </strong>
        <p>
          {judgement && tr(q.status) + " · "}
          {tr(world.lines[q.line])} · {tr(c.town)} · {money(q.amount)}
          {c.result?.fine ? tr(" · {0} fine", money(c.result.fine)) : ""}
        </p>
      </div>
      <button className="primary" onClick={() => go(Screen.Country)}>
        {tr("Open country view")} <ArrowRight size={15} />
      </button>
    </div>
  );
}

function CaseStakes({ line, proof }: { line: number; proof: boolean }) {
  const g = useGame();
  const bonus = streakBonus(g);
  const { refused, overturned, detection, scrutiny } = caseRates;
  const verified = caseRates.verified + bonus;
  const points = (rate: number) => Math.round(rate * 100);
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
      <summary>{tr("How could this decision affect your company?")}</summary>
      <p>
        {tr(
          "Effects last 365 days after the case closes. Each pair shows your current chance → estimated chance with that effect alone.",
        )}
      </p>
      <h4>
        {tr("Customer renewals ·")} {tr(world.lines[line])}
      </h4>
      <p>
        {tr(
          "Each customer’s chance of renewing changes, including those insured through partners.",
        )}
        {tr(
          renewals
            ? " Figures show the average for eligible direct policies at today’s prices."
            : " No eligible direct policies to estimate today.",
        )}
      </p>
      <p>
        {tr("Verify the incident against an independent record")}
        {tr(proof && " and collect proof of value")}{" "}
        {tr(
          "before paying a genuine claim (+{0} percentage points)",
          points(verified),
        )}{" "}
        {renewals && change(renewals[0], renewals[1])}
      </p>
      <p>
        {tr("Refuse a genuine claim (−4 percentage points)")}{" "}
        {renewals && change(renewals[0], renewals[2])}
      </p>
      <p>
        {tr(
          "If the Board overturns that refusal (−8 percentage points instead)",
        )}{" "}
        {renewals && change(renewals[0], renewals[3])}
      </p>
      <h4>
        {tr("Automatic fraud checks ·")} {tr(world.lines[line])}
      </h4>
      <p>
        {tr(
          "Chance your team flags a future fraudulent claim on this product. Partners use their own checks.",
        )}
      </p>
      <p>
        {tr(
          "Refuse fraud and cite the record you checked (+{0} percentage points)",
          points(detection + bonus),
        )}{" "}
        {change(detect, claimDetection(g, line, detection + bonus))}
      </p>
      <p>
        {tr("Pay a fraudulent claim (−6 percentage points)")}{" "}
        {change(detect, claimDetection(g, line, -detection))}
      </p>
      <h4>{tr("Monthly audit chance · Entire company")}</h4>
      <p>
        {tr(
          "Two wrongful refusals across any products within two years raise the chance of an audit each eligible month by 10 percentage points.",
        )}{" "}
        {repeat ? (
          <>
            {tr("Already in effect at")} {pct(auditChance(g) * 100)}
            {tr(". Another refusal can extend it.")}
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
  if (!points) return <>{tr("No renewal or fraud detection bonus earned.")}</>;
  return (
    <>
      {tr(
        e.renewal
          ? "Customer renewal chance"
          : "Chance of automatically flagging fraud",
      )}{" "}
      <b className={points > 0 ? "good" : "bad"}>
        {points > 0 ? "+" : ""}
        {points} {tr("percentage points")}
      </b>
      {tr(
        e.scrutiny &&
          " · Repeat wrongful refusal raises monthly company audit risk by 10 percentage points",
      )}{" "}
      {tr("through")} {date(e.until - 2)}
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
    (c.bluff && c.questions.find((x) => x.id === decisiveCheck(c))) ??
    c.questions.find((x) => x.after && c.asked.includes(x.after)) ??
    c.questions.find((x) => x.after)!;
  const lie = c.questions.find((x) => x.id === c.bluff);
  const open = unlocked(c, decisive);
  const first = c.questions.find((x) => x.id === decisive.after)!;
  const proof = c.questions.find((x) => x.id === "proof")!;
  return (
    <section className="caseFinding">
      <small>
        {tr(r.fine ? "Valdoria Disputes Board" : "File closed")} ·{" "}
        {date(r.day - 1)}
      </small>
      <h3>
        {tr(q.status)} · {tr(q.fraud || "Genuine loss")}
      </h3>
      {c.refusal && !r.fine && !q.fraud && (
        <p>
          {tr(
            "The customer did not appeal. The refusal still resulted in a complaint.",
          )}
        </p>
      )}
      {r.fine > 0 && (
        <p>
          {tr(
            c.refusal?.citation === "proof"
              ? "The customer has now provided the proof your policy requires."
              : "The independent records resolve the discrepancy in the customer’s favour.",
          )}{" "}
          {tr("The Board orders full payment and a fine.")}
        </p>
      )}
      {c.terms.proof && !q.fraud && !c.asked.includes("proof") && (
        <p>
          <b>{tr("Missing from your file")}</b> · {tr(proof.answer)}
        </p>
      )}
      {lie && (
        <p className="caseLie">
          <b>{tr("The customer lied")}</b> · “{tr(lie.answer)}”{" "}
          {tr(
            c.asked.includes(lie.id) &&
              "Their manner changed when they said this.",
          )}
        </p>
      )}
      {c.conclusion && !lie && !checked && !open && (
        <p>
          <b>{tr(first.source)}</b> · <Answer item={first} />
        </p>
      )}
      {!checked && (
        <p>
          <b>
            {tr("Missed lead ·")} {tr(decisive.source)}
          </b>{" "}
          <Answer item={decisive} />
        </p>
      )}
      {checked && judgement.grade === "uncited" && (
        <p>
          {tr(
            "Choose “{0}” when sending the refusal to get credit for that check.",
            tr(evidenceLabel(c, checked.source)),
          )}
        </p>
      )}
      {!checked && open && (
        <p>
          {tr(
            first.attachment
              ? "Use “{0}” to compare the two records."
              : "Follow up with “{0}” to check the customer’s answer.",
            tr(decisive.prompt),
          )}
        </p>
      )}
      {!checked && !open && (
        <p>
          {tr(
            first.attachment
              ? "Start with “{0}” to unlock this check."
              : "Ask “{0}” to unlock this check.",
            tr(first.prompt),
          )}
        </p>
      )}
      {r.effect && (
        <p className="caseOutcome">
          <Effect effect={r.effect} />
        </p>
      )}
      <div className="caseTotals">
        {c.refusal && q.fraud && (
          <b className="good">
            {tr("Payout prevented")} {money(q.amount)}
          </b>
        )}
        <b>
          {tr("Paid")} {money(q.paid ?? 0)}
        </b>
        {r.recovered > 0 && (
          <span>
            {tr("Recovered")} {scoreMoney(r.recovered)}
          </span>
        )}
        {r.fine > 0 && (
          <b className="bad">
            {tr("Fine")} {money(r.fine)}
          </b>
        )}
        <span>
          {tr("Net outflow")} {scoreMoney((q.paid ?? 0) + r.fine - r.recovered)}
        </span>
        <span>
          {tr("Reputation")} {r.reputation > 0 ? "+" : ""}
          {grouped(+r.reputation.toFixed(3))}
        </span>
      </div>
    </section>
  );
}

function Answer({ item }: { item: Question }) {
  let rest = tr(item.answer);
  const phrases = item.references?.map((reference, index) => {
    const value = tr(reference);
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
  // When either document can be opened first, offer the second only as
  // a follow-up so the comparison counts towards the decision review.
  const recordStart = (item: Question) =>
    !item.after &&
    (item.attachment?.kind === "identity" ||
      item.attachment?.kind === "register");
  const started = transcript.some(recordStart);
  const questions = availableQuestions(c).filter(
    (item) => !started || !recordStart(item),
  );
  const [tab, showTab] = useState<DossierTab>(
    transcript.length ? "evidence" : "form",
  );
  const active = !c.refusal && !c.result && !g.ending;
  const judgement = caseJudgement(c);
  const options = refusalReasons(c);
  const remaining = turnsLeft(c);
  useEffect(() => {
    if (active || interviewFocus === id)
      ref.current?.scrollIntoView?.({ block: "start" });
  }, [id, active, interviewFocus, c.result]);
  return (
    <article
      className="caseFile"
      ref={ref}
      aria-label={tr("Claim interview #{0}", id)}
    >
      <div className="caseHead">
        <div>
          <small>
            {tr(c.illustration === "bear" && "Rare event · ")}
            {tr("Claim #")}
            {id} · {date(q.day - 1)} · {tr(c.town)}
          </small>
          <h2>{tr(c.title)}</h2>
        </div>
        <div>
          <small>{tr("Claim amount")}</small>
          <h2>{money(q.amount)}</h2>
        </div>
      </div>
      {judgement && <Verdict file={c} judgement={judgement} />}
      <div
        className={
          "caseBody" +
          (tab === "evidence" && active && !remaining ? " caseCompare" : "")
        }
      >
        <div className="caseIntake">
          <Dossier file={c} transcript={transcript} tab={tab} show={showTab} />
          <div className="caseTerms">
            {tab === "evidence" && <FileNote file={c} />}
            {c.event && <p className="amber">{tr(c.event)}</p>}
            {active && c.conclusion && (
              <CaseStakes line={q.line} proof={x.proof} />
            )}
            {active && <StreakNote streak={caseStreak(g, c)} />}
          </div>
        </div>
        <div className="caseDialogue">
          {judgement && <Finding file={c} judgement={judgement} />}
          <small>
            {tr(active ? "Interview · Time paused" : "Interview record")}
          </small>
          <div
            role="log"
            aria-label={tr("Interview transcript")}
            aria-live="polite"
          >
            {transcript.map((item) => {
              return (
                <div className="caseReply" key={item.id}>
                  <b>{tr(item.prompt)}</b>
                  <p>
                    <strong>{tr(item.source)}</strong> · <Answer item={item} />
                  </p>
                  {item.tone && <p className="caseTone">{tr(item.tone)}</p>}
                </div>
              );
            })}
          </div>
          {active && (
            <>
              {c.lead && (
                <p className="good">
                  {tr("Investigator ·")} {tr(c.lead)}
                </p>
              )}
              <p>
                {remaining ? (
                  <>
                    {tr(
                      c.questions.some(recordStart)
                        ? "Checking each record costs one turn. You can reopen Evidence and Cover for free."
                        : "Customers can lie, records can’t. Each step costs one turn. Small talk shows how this customer normally answers and opens both records after your next question. A change in manner may be a lie or just nerves.",
                    )}
                    {tr(
                      x.proof &&
                        !c.asked.includes("proof") &&
                        " Save one turn for proof of value if you plan to pay.",
                    )}
                  </>
                ) : (
                  tr("Compare the answers with the evidence before deciding.")
                )}
              </p>
              {questions.map((item) => (
                <button
                  className={"caseQuestion" + (item.after ? " follow" : "")}
                  key={item.id}
                  disabled={!!choice}
                  onClick={() => {
                    dispatch({ kind: "askClaim", id, question: item.id });
                    showTab("evidence");
                  }}
                >
                  <span>
                    {item.after && (
                      <small>
                        {tr("Follow up ·")} {tr(item.source)}
                      </small>
                    )}
                    {item.id === "proof" && (
                      <small>
                        {tr(
                          x.proof
                            ? "Required proof of value"
                            : "Proof of value",
                        )}
                      </small>
                    )}
                    {tr(item.prompt)}
                  </span>
                  {item.after ? <Search size={16} /> : <ArrowRight size={16} />}
                </button>
              ))}
            </>
          )}
          {c.refusal && (
            <p>
              <b>{tr("Your refusal")}</b> · {tr(c.refusal.reason)}
            </p>
          )}
          {c.refusal && !c.result && !g.ending && (
            <p>
              {tr(
                "Review window open. The full reserve remains in place for 14–21 days. Resume time to continue.",
              )}
            </p>
          )}
          {g.ending && !c.result && (
            <p>{tr("Company closed with this claim outstanding.")}</p>
          )}
        </div>
      </div>
      {active && (
        <div className="caseDecision">
          {choice === "reject" && (
            <>
              <label>
                {tr("Reason for refusal")}
                <select
                  aria-label={tr("Reason for refusal")}
                  value={citation}
                  onChange={(e) => cite(e.target.value)}
                >
                  <option value="">{tr("Select evidence…")}</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {tr(o.label)}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                {tr(
                  "The customer can appeal within 14–21 days. An overturned refusal costs {0} plus a {1} fine and reputation damage.",
                  money(q.amount),
                  money(boardFine(q)),
                )}
                {tr(
                  c.conclusion &&
                    " A wrongful refusal makes customers on this product less likely to renew for a year.",
                )}
              </p>
            </>
          )}
          {choice === "grant" && (
            <p>
              {tr(
                "Pay {0} now and close this claim? This decision is final.",
                money(q.amount),
              )}
              {tr(
                c.conclusion &&
                  " Paying a fraudulent claim makes your automatic checks less likely to flag fraud on this product for a year.",
              )}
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
                  {tr("Back")}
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
                  {tr(choice === "grant" ? "Confirm grant" : "Send refusal")}
                </button>
              </>
            ) : (
              <>
                <b aria-live="polite">
                  {remaining} {tr("of")} {turnLimit(c)} {tr("left")}
                </b>
                <ExtraTurn file={c} />
                <button className="danger" onClick={() => choose("reject")}>
                  {tr("Reject")}
                </button>
                <button className="primary" onClick={() => choose("grant")}>
                  {tr("Grant")} {money(q.amount)}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export function InterviewModal() {
  const g = useGame();
  const file = g.interviews?.find((c) => c.claim.id === interviewFocus);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [file]);
  if (!file) return null;
  return (
    <dialog
      className="caseModal"
      ref={ref}
      aria-label={tr("Claim interview #{0}", file.claim.id)}
      onCancel={closeInterviewFile}
    >
      <button
        className="caseClose"
        onClick={closeInterviewFile}
        aria-label={tr("Close file")}
      >
        <X size={18} />
      </button>
      {file.assessment ? (
        <AssessmentFile key={file.claim.id} file={file} />
      ) : (
        <InterviewFile key={file.claim.id} file={file} />
      )}
    </dialog>
  );
}

export function InterviewDesk() {
  const g = useGame();
  const files = g.interviews?.filter((c) => c.result || c.refusal);
  if (!files?.length) return null;
  const effects = files.filter(
    (c) =>
      c.result?.effect &&
      c.result.effect.until > g.day &&
      (c.result.effect.renewal || c.result.effect.detection),
  );
  return (
    <Box
      className="caseDesk"
      title={tr("Interview files")}
      icon={<FolderOpen size={18} />}
    >
      <StreakNote streak={caseStreak(g)} />
      <div className="casePicker">
        <select
          aria-label={tr("Interview files")}
          value={files[0].claim.id}
          onChange={(e) => reviewInterview(Number(e.target.value))}
        >
          {files.map((c) => (
            <option key={c.claim.id} value={c.claim.id}>
              #{c.claim.id} · {tr(c.title)} ·{" "}
              {tr(
                c.result
                  ? decisionLabel(caseJudgement(c)!) + " · " + c.claim.status
                  : "Under review",
              )}
            </option>
          ))}
        </select>
        <button
          className="secondary"
          onClick={() => reviewInterview(files[0].claim.id)}
        >
          {tr("Open file")}
        </button>
      </div>
      {effects.length > 0 && (
        <div className="caseEffects">
          <small>{tr("Active claim decisions")}</small>
          {effects.map((c) => (
            <p key={c.claim.id}>
              <button onClick={() => reviewInterview(c.claim.id)}>
                #{c.claim.id} · {tr(world.lines[c.claim.line])}
              </button>
              {" · "}
              <Effect effect={c.result!.effect!} />
            </p>
          ))}
          {effects.some((c) => c.result?.effect?.scrutiny) && (
            <p>{tr("Overlapping audit penalties do not stack.")}</p>
          )}
        </div>
      )}
    </Box>
  );
}
