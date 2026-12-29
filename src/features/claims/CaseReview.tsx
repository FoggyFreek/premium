import type { ReactNode, Ref } from "react";
import {
  ArrowRight,
  ChevronDown,
  CircleCheck,
  CircleX,
  FileWarning,
  FolderOpen,
  ReceiptText,
  SearchCheck,
} from "lucide-react";
import { Help } from "../../components/Help";
import {
  caseJudgement,
  caseRates,
  caseReputation,
} from "../../engine/interviewImpact";
import type { Interview } from "../../engine/interviews";
import { world } from "../../engine/model";
import { date, decimal, grouped, money, scoreMoney } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { closeInterviewFile } from "../../stores/game";

const tr = translator("claims");

export function ReputationStakes({ file }: { file: Interview }) {
  const rep = caseReputation(file);
  return (
    <div className="caseReputation">
      <small>
        {tr("Reputation")}
        <Help label={tr("Reputation")}>
          {tr(
            "Larger claims carry more weight. A correct decision backed by evidence earns the bonus. Gains taper above 50.",
          )}{" "}
          {tr(
            file.assessment
              ? "A false fraud accusation costs the most. An overturned refusal costs {0} points."
              : "An overturned refusal costs the most. Paying a fraudulent claim costs {0} points.",
            grouped(Math.abs(file.assessment ? rep.overturned : rep.overpaid)),
          )}
        </Help>
      </small>
      <div>
        <b className="good">+{grouped(rep.supported)}</b>
        <b className="bad">
          {grouped(file.assessment ? rep.accused : rep.overturned)}
        </b>
      </div>
    </div>
  );
}

export const grades = {
  supported: "Well investigated",
  guess: "Lucky guess",
  missingProof: "Missing proof",
  uncited: "Evidence not cited",
  wrong: "Incorrect decision",
};

function Impact({ file: c }: { file: Interview }) {
  const d = c.assessment;
  const { fine, recovered, reputation, effect } = c.result!;
  const paid = d?.total ?? c.claim.paid ?? 0;
  const filed = d ? c.loss : c.claim.amount;
  const net = paid + fine - recovered;
  const change = +reputation.toFixed(3);
  const points = (n: number) =>
    tr("{0} pp", (n > 0 ? "+" : "") + Math.round(n * 100));
  const until = effect && tr("through {0}", date(effect.until - 2));
  return (
    <>
      <div className="caseAmounts">
        {filed !== paid && (
          <>
            <dl>
              <dt>{tr(d ? "Filed" : "Claim amount")}</dt>{" "}
              <dd>{money(filed)}</dd>
            </dl>
            <ArrowRight size={20} aria-hidden="true" />
          </>
        )}
        <dl>
          <dt>{tr(filed === paid ? "Paid in full" : "Paid")}</dt>{" "}
          <dd>{money(paid)}</dd>
        </dl>
      </div>
      <dl className="caseImpact">
        {!!d?.saved && (
          <div>
            <dt>{tr("Overpayment prevented")}</dt>{" "}
            <dd className="good">{money(d.saved)}</dd>
          </div>
        )}
        {!!d?.corrected && (
          <div>
            <dt>{tr("Additional payment")}</dt> <dd>{money(d.corrected)}</dd>
          </div>
        )}
        {d && paid > d.due! && (
          <div>
            <dt>{tr("Overpayment")}</dt>{" "}
            <dd className="bad">{money(paid - d.due!)}</dd>
          </div>
        )}
        {!d && c.refusal && c.claim.fraud && (
          <div>
            <dt>{tr("Payout prevented")}</dt>{" "}
            <dd className="good">{money(c.claim.amount)}</dd>
          </div>
        )}
        {!!fine && (
          <div>
            <dt>{tr("Fine")}</dt> <dd className="bad">{money(fine)}</dd>
          </div>
        )}
        {!!recovered && (
          <div>
            <dt>{tr("Recovered")}</dt> <dd>{scoreMoney(recovered)}</dd>
          </div>
        )}
        {(!!fine || !!recovered) && (
          <div>
            <dt>{tr("Net cost")}</dt> <dd>{scoreMoney(net)}</dd>
          </div>
        )}
        <div>
          <dt>
            {tr("Reputation")}
            {d?.before !== undefined && d.after !== undefined && (
              <span>
                {decimal(d.before, 1)} → {decimal(d.after, 1)}
              </span>
            )}
          </dt>{" "}
          <dd className={change > 0 ? "good" : change < 0 ? "bad" : undefined}>
            {change > 0 ? "+" : ""}
            {grouped(change)}
          </dd>
        </div>
        {effect && (
          <>
            {!!effect.renewal && (
              <div>
                <dt>
                  {tr("{0} renewals", tr(world.lines[c.claim.line]))}
                  <span>{until}</span>
                </dt>{" "}
                <dd className={effect.renewal > 0 ? "good" : "bad"}>
                  {points(effect.renewal)}
                </dd>
              </div>
            )}
            {!!effect.detection && (
              <div>
                <dt>
                  {tr("Fraud detection")}
                  <span>{until}</span>
                </dt>{" "}
                <dd className={effect.detection > 0 ? "good" : "bad"}>
                  {points(effect.detection)}
                </dd>
              </div>
            )}
            {effect.scrutiny && (
              <div>
                <dt>
                  {tr("Audit risk")}
                  <span>{until}</span>
                </dt>{" "}
                <dd className="bad">{points(caseRates.scrutiny)}</dd>
              </div>
            )}
          </>
        )}
      </dl>
    </>
  );
}

export function CaseReview({
  file: c,
  breakdown,
  findings,
  compare,
  bodyRef,
  children,
}: {
  file: Interview;
  breakdown?: ReactNode;
  findings: ReactNode;
  compare?: boolean;
  bodyRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  const body = (
    <div
      ref={bodyRef}
      className={compare ? "caseBody caseCompare" : "caseBody"}
    >
      {children}
    </div>
  );
  if (!c.result) return body;
  const { grade } = caseJudgement(c)!;
  const Icon =
    grade === "supported"
      ? CircleCheck
      : grade === "wrong"
        ? CircleX
        : FileWarning;
  const outcome = c.assessment
    ? grade === "uncited"
      ? "Insufficient evidence"
      : c.claim.status
    : c.refusal
      ? c.claim.fraud
        ? "Fraud prevented"
        : "Wrongful refusal"
      : c.claim.fraud
        ? "Fraud paid"
        : "Genuine claim paid";
  return (
    <>
      <section
        className="caseReview"
        aria-label={tr("Decision review")}
        data-grade={grade}
      >
        <div
          className="reviewVerdict"
          role="status"
          aria-label={tr("Decision review")}
        >
          <Icon size={34} aria-hidden="true" />
          <div>
            <h3>
              {tr(
                c.assessment && grade === "uncited"
                  ? "Correct decision"
                  : grades[grade],
              )}
            </h3>
            <p>{tr(outcome)}</p>
          </div>
        </div>
        <Impact file={c} />
        {breakdown && (
          <details>
            <summary>
              <ReceiptText size={18} />
              {tr("Payment breakdown")}
              <ChevronDown size={18} />
            </summary>
            <div>{breakdown}</div>
          </details>
        )}
        <details>
          <summary>
            <SearchCheck size={18} />
            {tr("Findings")}
            <ChevronDown size={18} />
          </summary>
          <div>{findings}</div>
        </details>
      </section>
      <details className="caseRecord">
        <summary>
          <FolderOpen size={18} />
          {tr("Full file")}
          <ChevronDown size={18} />
        </summary>
        {body}
      </details>
      <div className="reviewActions">
        <button className="primary" onClick={closeInterviewFile}>
          {tr("Done")}
        </button>
      </div>
    </>
  );
}
