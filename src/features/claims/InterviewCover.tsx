import { CarrierText } from "../../components/Carrier";
import { ModuleTerms } from "../../components/ModuleTerms";
import type { Interview } from "../../engine/interviews";
import { world } from "../../engine/model";
import { activeMeasures, segments } from "../../engine/risk";
import { date, money, rounded, scoreMoney } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("claims");

export function InterviewCover({ file: c }: { file: Interview }) {
  const { claim: q, terms: x } = c;
  const extra = activeMeasures(x, q.line, c.segment).filter((m) => !m.flag);
  return (
    <section className="claimPaper claimCover" aria-label={tr("Issued cover")}>
      <div className="documentHeading">
        <span>{tr("Issued cover")}</span>
        <span>{tr(world.lines[q.line])}</span>
      </div>
      <dl>
        <dt>{tr("Segment")}</dt>
        <dd>{tr(segments[q.line][c.segment])}</dd>
        <dt>{tr("Channel")}</dt>
        <dd>
          {q.partner === undefined ? (
            tr("Own book")
          ) : (
            <CarrierText>{world.partners[q.partner].name}</CarrierText>
          )}
        </dd>
        {(!c.conclusion || c.result) && (
          <>
            <dt>{tr("Risk score")}</dt>
            <dd>
              {c.screened ? tr("{0}/100", q.score) : tr("Screening offline")}
            </dd>
          </>
        )}
      </dl>
      <dl>
        <dt>{tr("Loss before cover")}</dt>
        <dd>{scoreMoney(c.loss)}</dd>
        <dt>
          {tr(x.modules ? "Reimbursement before limits" : "Reimbursement")}
        </dt>
        <dd>{rounded(x.cover * 100)}%</dd>
        <dt>{tr("Deductible")}</dt>
        <dd>{money(x.excess)}</dd>
      </dl>
      <ModuleTerms
        x={x}
        line={q.line}
        tabular
        renderExclusions={(omitted, declined) => (
          <dl>
            <dt>{tr("Excluded main perils")}</dt>
            <dd>{omitted || tr("None")}</dd>
            {declined && (
              <>
                <dt>{tr("Declined cover")}</dt>
                <dd>{declined}</dd>
              </>
            )}
          </dl>
        )}
      />
      <dl>
        <dt>{tr("Proof of value")}</dt>
        <dd>
          {tr(
            x.proof ? "Receipt or valuation report required" : "Not required",
          )}
        </dd>
        {x.frame && (
          <>
            <dt>{tr("Frame registration")}</dt>
            <dd>{tr("Required")}</dd>
          </>
        )}
        {x.wait && (
          <>
            <dt>{tr("Waiting period")}</dt>
            <dd>{tr("Served")}</dd>
          </>
        )}
        {!!extra.length && (
          <>
            <dt>{tr("Additional conditions")}</dt>
            <dd>
              {extra.map((m) => (
                <div key={m.id}>{tr(m.name)}</div>
              ))}
            </dd>
          </>
        )}
      </dl>
      <dl>
        <dt>{tr("Customer since")}</dt>
        <dd>{date(Math.max(0, c.joined - 1))}</dd>
        <dt>{tr("Current term from")}</dt>
        <dd>{date(Math.max(0, c.renewed - 1))}</dd>
      </dl>
    </section>
  );
}
