import {
  Activity,
  ArrowRight,
  ChartNoAxesCombined,
  ClipboardCheck,
  CloudLightning,
  Files,
  FlaskConical,
  Handshake,
  Layers,
  LockKeyhole,
  Pause,
  ScanSearch,
  Search,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { CarrierText } from "../../components/Carrier";
import {
  blank,
  causeMeasures,
  needsMart,
  sameFocus,
  sameStudy,
  studyMetrics,
  type Dim,
  type Finding,
  type Focus,
  type Study,
  type StudyMetric,
} from "../../engine/analytics";
import type { Game } from "../../engine/model";
import { riskProgress } from "../../engine/analystAdvice";
import { measureById, pricingMeasures } from "../../engine/risk";
import {
  analysisPaused,
  featureProject,
  focusReady,
  hasFeature,
  studyDays,
} from "../../engine/systems";
import { researchOptions, researchOrder } from "../../engine/studies";
import { dispatch, reviewProject, reviewProduct } from "../../stores/game";
import { date, decimal, money } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { selectionLabel } from "./format";
import { researchQuestion } from "./researchQuestions";

const tr = translator("dataRoom");

const findings = {
  intro: { label: "First review complete", icon: ClipboardCheck },
  cause: { label: "Root cause found", icon: ShieldCheck },
  deeper: { label: "Dig deeper", icon: Search },
  event: { label: "Passing event", icon: CloudLightning },
  noise: { label: "Normal variation", icon: Activity },
  spread: { label: "Spread across products", icon: Layers },
  partner: { label: "Partner book", icon: Handshake },
  selection: { label: "Selection reviewed", icon: ScanSearch },
} satisfies Record<Finding["kind"], { label: string; icon: typeof Search }>;

export type OpenStudy = (
  focus: Focus,
  dim: Dim | undefined,
  metric: StudyMetric,
  reported?: Pick<Study, "from" | "to">,
) => void;

export function AnalystReports({
  g,
  running,
  slots,
  open,
}: {
  g: Game;
  running: Study[];
  slots: number;
  open: OpenStudy;
}) {
  const completed = g.studies
    .filter((s) => s.done)
    .sort((a, b) => b.due - a.due || b.id - a.id);
  if (!g.studies.length)
    return (
      <div className="reportsEmpty">
        <Files size={26} />
        <strong>{tr("No reports yet")}</strong>
        <p>
          {tr(
            "Start a study in Scan to track its progress and read the findings here.",
          )}
        </p>
      </div>
    );
  return (
    <ul className="reports">
      {running.map((study, index) => {
        const paused = index >= slots || analysisPaused(g);
        const Icon = paused ? Pause : Timer;
        const subject = selectionLabel(study.focus);
        return (
          <li
            key={study.id}
            id={"study-" + study.id}
            className="report running"
          >
            <div className="reportHeading">
              <span>
                <Icon size={16} />
                {paused ? tr("Paused") : tr("In progress")}
              </span>
              {!paused && <time>{tr("Due {0}", date(study.due))}</time>}
            </div>
            <strong>
              <CarrierText>{subject}</CarrierText>
            </strong>
            <span>
              {study.topic
                ? researchQuestion(measureById.get(study.topic)!)
                : tr(
                    study.intro
                      ? "First review"
                      : studyMetrics.find((m) => m.id === study.metric)!.label,
                  )}
            </span>
            <progress
              aria-label={subject}
              max={study.due - study.day}
              value={g.day - study.day}
            />
          </li>
        );
      })}
      {completed.map((study) => (
        <Report
          key={study.id}
          g={g}
          study={study}
          open={open}
          busy={
            running.length >= slots ||
            running.some(
              (s) =>
                s.metric === study.metric && sameFocus(s.focus, study.focus),
            )
          }
        />
      ))}
    </ul>
  );
}

function Report({
  g,
  study,
  open,
  busy,
}: {
  g: Game;
  study: Study;
  open: OpenStudy;
  busy: boolean;
}) {
  const result = study.result!;
  const { focus, metric, from, to } = study;
  const { line, segment, peril } = focus;
  const next = result.next;
  const complete = riskProgress(g, next ?? focus)?.complete;
  const followed =
    next &&
    g.studies.findLast(
      (s) =>
        !s.intro && s.from === from && s.to === to && sameFocus(s.focus, next),
    );
  const mart = hasFeature(g, "mart");
  const pricing = pricingMeasures.some((m) => result.measures.includes(m.id));
  const options =
    !pricing && result.kind === "cause"
      ? causeMeasures(line, segment, peril, metric)
      : [];
  const reprice =
    result.kind === "cause" && !options.length && !result.measures.length;
  const latest = !g.studies.some(
    (s) => s.id > study.id && s.result?.kind === "cause" && sameStudy(study, s),
  );
  const remaining = latest || pricing ? researchOptions(g, study) : [];
  const available = remaining.filter((m) => mart || !needsMart(m));
  const needsProject =
    remaining.length > available.length ||
    (result.kind === "deeper" && !next && !mart);
  const reason = !g.teams[3].count
    ? tr("Hire an analyst to unlock studies and risk measures.")
    : busy
      ? tr("Analysts busy")
      : g.cash < g.p.studyFee
        ? tr("Insufficient cash")
        : null;
  const { label, icon: Icon } =
    complete && next
      ? { label: "Lead investigated", icon: ShieldCheck }
      : reprice
        ? { label: "Cause found · reprice", icon: ChartNoAxesCombined }
        : findings[result.kind];
  return (
    <li id={"study-" + study.id} className={"report " + result.kind}>
      <div className="reportHeading">
        <span>
          <Icon size={16} />
          {study.topic || pricing ? tr("Measure discovered") : tr(label)}
        </span>
        <time>{date(study.due)}</time>
      </div>
      <strong>
        <CarrierText>{selectionLabel(study.focus)}</CarrierText>
      </strong>
      {!study.intro && !study.topic && !pricing && (
        <div className="reportMetric">
          {tr(studyMetrics.find((m) => m.id === study.metric)!.label)}
          {result.ratio !== null && (
            <span>{tr("{0}× expected", decimal(result.ratio, 2))}</span>
          )}
        </div>
      )}
      {study.topic && <b>{researchQuestion(measureById.get(study.topic)!)}</b>}
      {result.kind !== "cause" ||
      !result.measures.length ||
      (pricing && !study.topic) ? (
        <p>{tr(result.text)}</p>
      ) : null}
      {result.kind === "event" && (
        <p>
          {tr(
            "If losses stay high, study the product over at least four complete months. Analysts check whether the same risk stands out in both halves.",
          )}
        </p>
      )}
      {result.measures.length > 0 && (
        <div className="reportMeasures">
          {result.measures.map((id) => (
            <span key={id}>
              <ShieldCheck size={13} />
              {tr("Unlocked · {0}", tr(measureById.get(id)!.name))}
            </span>
          ))}
        </div>
      )}
      {complete && (
        <b>
          {tr("All measures discovered · {0}", selectionLabel(next ?? focus))}
        </b>
      )}
      {pricing && <p>{tr("Available for all products.")}</p>}
      {(complete ||
        result.measures.length > 0 ||
        options.some((m) => g.unlocked.includes(m.id))) && (
        <button
          type="button"
          data-review-measures={result.measures.join(" ")}
          onClick={() =>
            open(blank(next?.line ?? focus.line), undefined, study.metric)
          }
        >
          {tr("Review measures")} <ArrowRight size={15} />
        </button>
      )}
      {reprice && g.products[line] && (
        <button type="button" onClick={() => reviewProduct(line)}>
          {tr("Review pricing")} <ArrowRight size={15} />
        </button>
      )}
      {complete ? null : followed ? (
        <button
          type="button"
          onClick={() =>
            document
              .getElementById("study-" + followed.id)
              ?.scrollIntoView?.({ block: "nearest" })
          }
        >
          {tr(
            followed.done
              ? "Lead investigated · View report"
              : "Investigation in progress",
          )}
          <ArrowRight size={15} />
        </button>
      ) : (
        next && (
          <>
            <b>{tr("Next · {0}", selectionLabel(next))}</b>
            <button
              type="button"
              disabled={!focusReady(g, next)}
              onClick={() => open(next, result.dim, metric, { from, to })}
            >
              {focusReady(g, next)
                ? tr("Follow the lead")
                : tr(
                    "Needs the {0}",
                    tr(featureProject("mart").name).toLowerCase(),
                  )}
              <ArrowRight size={15} />
            </button>
          </>
        )
      )}
      {!!available.length && (
        <div className="researchOptions">
          <strong>{tr("Further research")}</strong>
          <span>
            {tr(
              "Each question unlocks one more option in {0} days.",
              studyDays(g),
            )}
          </span>
          {available.map((m) => (
            <button
              type="button"
              key={m.id}
              disabled={!!reason}
              onClick={() => dispatch(researchOrder(study, m.id))}
            >
              {researchQuestion(m)}
              <b>
                <FlaskConical size={13} />
                {money(g.p.studyFee, true)}
              </b>
            </button>
          ))}
          {reason && <span className="amber">{reason}</span>}
        </div>
      )}
      {needsProject && (
        <button
          type="button"
          onClick={() => reviewProject(featureProject("mart").id)}
        >
          <LockKeyhole size={14} />
          {tr("Research the claims data mart for more options")}
        </button>
      )}
      {result.kind === "deeper" && !next && mart && (
        <button
          type="button"
          onClick={() => open(focus, "peril", metric, { from, to })}
        >
          {tr("Revisit with the claims data mart")} <ArrowRight size={15} />
        </button>
      )}
    </li>
  );
}
