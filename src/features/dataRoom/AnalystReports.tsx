import { useLayoutEffect, useState } from "react";
import { Help } from "../../components/Help";
import { Screen } from "../../lib/screens";
import {
  Activity,
  Archive,
  ArrowRight,
  ChevronDown,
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
  monthLabel,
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
import {
  dispatch,
  go,
  selectPartner,
  reviewProject,
  reviewProduct,
} from "../../stores/game";
import { date, decimal, money } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { selectionLabel } from "./format";
import { researchQuestion } from "./researchQuestions";

const tr = translator("dataRoom");

const recentCount = 3;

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
  initialStudy,
}: {
  g: Game;
  running: Study[];
  slots: number;
  open: OpenStudy;
  initialStudy?: number;
}) {
  const completed = g.studies
    .filter((s) => s.done)
    .sort((a, b) => b.due - a.due || b.id - a.id);
  const recent = completed.slice(0, recentCount);
  const older = completed.slice(recentCount);
  // Follow the newest completion until the player chooses a specific report.
  const [selected, select] = useState<number | null | undefined>(initialStudy);
  const [historyOpen, setHistoryOpen] = useState(false);
  const current = selected === undefined ? completed[0]?.id : selected;
  const inHistory = older.some((s) => s.id === current);
  const showHistory = historyOpen || inHistory;

  useLayoutEffect(() => {
    if (selected == null) return;
    const item = document.getElementById("study-" + selected);
    const target = item?.querySelector("button") ?? item;
    target?.focus({ preventScroll: true });
    item?.scrollIntoView?.({ block: "nearest" });
  }, [selected]);

  function report(study: Study) {
    return (
      <Report
        key={study.id}
        g={g}
        study={study}
        open={open}
        expanded={current === study.id}
        select={select}
        busy={
          running.length >= slots ||
          running.some(
            (s) => s.metric === study.metric && sameFocus(s.focus, study.focus),
          )
        }
      />
    );
  }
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
    <>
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
              tabIndex={-1}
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
                        : studyMetrics.find((m) => m.id === study.metric)!
                            .label,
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
        {recent.map(report)}
      </ul>
      {older.length > 0 && (
        <>
          <button
            type="button"
            className="studyHistory"
            aria-expanded={showHistory}
            onClick={() => {
              if (inHistory) select(null);
              setHistoryOpen(!showHistory);
            }}
          >
            <Archive size={15} />
            {tr("Older studies")} <b>{older.length}</b>
            <ChevronDown size={15} />
          </button>
          {showHistory && <ul className="reports">{older.map(report)}</ul>}
        </>
      )}
    </>
  );
}

function Report({
  g,
  study,
  open,
  busy,
  expanded,
  select,
}: {
  g: Game;
  study: Study;
  open: OpenStudy;
  busy: boolean;
  expanded: boolean;
  select: (id: number | null) => void;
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
  const remaining =
    expanded && (latest || pricing) ? researchOptions(g, study) : [];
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
    (complete || followed?.done) && next
      ? { label: "Lead investigated", icon: ShieldCheck }
      : reprice
        ? { label: "Root cause found", icon: ChartNoAxesCombined }
        : findings[result.kind];
  const title = study.topic || pricing ? tr("Measure discovered") : tr(label);
  const subject = selectionLabel(focus);
  const lead = next && !complete && !followed;
  return (
    <li id={"study-" + study.id} className={"report " + result.kind}>
      <button
        type="button"
        className="studySummary"
        aria-expanded={expanded}
        onClick={() => select(expanded ? null : study.id)}
      >
        <strong>
          <CarrierText>{subject}</CarrierText>
        </strong>{" "}
        <time>{date(study.due)}</time> <ChevronDown size={15} />
        <span>
          <Icon size={15} />
          {title}
        </span>
      </button>
      {expanded && (
        <div className="studyFinding">
          <StudyEvidence
            study={study}
            subject={subject}
            pricing={pricing}
            reprice={reprice}
          />
          {result.kind === "partner" && (
            <button
              type="button"
              onClick={() => {
                if (focus.partner && focus.partner > 0)
                  selectPartner(focus.partner - 1);
                go(Screen.Partners);
              }}
            >
              {tr("Review partner book")} <ArrowRight size={15} />
            </button>
          )}
          {result.measures.length > 0 && (
            <div className="reportMeasures">
              {result.measures.map((id) => (
                <span key={id}>
                  <ShieldCheck size={13} />
                  {tr(measureById.get(id)!.name)}
                </span>
              ))}
            </div>
          )}
          {complete && <b>{tr("All measures discovered")}</b>}

          {lead && (
            <button
              type="button"
              aria-label={
                focusReady(g, next) ? tr("Follow the lead") : undefined
              }
              aria-describedby={"study-target-" + study.id}
              disabled={!focusReady(g, next)}
              onClick={() => open(next, result.dim, metric, { from, to })}
            >
              <span>
                {focusReady(g, next)
                  ? tr("Follow the lead")
                  : tr(
                      "Needs the {0}",
                      tr(featureProject("mart").name).toLowerCase(),
                    )}
                <span id={"study-target-" + study.id} className="studyTarget">
                  <CarrierText>{selectionLabel(next)}</CarrierText>
                </span>
              </span>
              <ArrowRight size={15} />
            </button>
          )}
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
          {!complete && followed && (
            <button type="button" onClick={() => select(followed.id)}>
              {tr(
                followed.done
                  ? "View follow-up report"
                  : "Investigation in progress",
              )}
              <ArrowRight size={15} />
            </button>
          )}
          {!!available.length && (
            <div className="researchOptions">
              <strong>
                {tr("Further research")}{" "}
                <Help label={tr("Further research")}>
                  {tr(
                    "Each question unlocks one more option in {0} days.",
                    studyDays(g),
                  )}
                </Help>
              </strong>
              {available.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  disabled={!!reason}
                  onClick={() => {
                    if (dispatch(researchOrder(study, m.id)))
                      select(g.studies.at(-1)!.id);
                  }}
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
        </div>
      )}
    </li>
  );
}

function StudyEvidence({
  study,
  subject,
  pricing,
  reprice,
}: {
  study: Study;
  subject: string;
  pricing: boolean;
  reprice: boolean;
}) {
  const { from, to, metric } = study;
  const result = study.result!;
  const period =
    from === to
      ? tr(monthLabel(from))
      : tr(monthLabel(from)) + " – " + tr(monthLabel(to));

  const showEvidence = result.kind === "deeper" || (pricing && !study.topic);
  const advice = {
    event: "If losses stay high, check at least four full months.",
    noise: "No change needed.",
    spread: "Review prices across products.",
    selection: "Check each product separately. No smaller group stands out.",
    partner: "Your own book is within range.",
    cause: reprice ? "No policy measure covers this risk." : null,
    intro: null,
    deeper: null,
  }[result.kind];
  return (
    <>
      <div className="reportMetric">
        <span>
          {study.intro
            ? tr("Measure discovered")
            : tr(studyMetrics.find((m) => m.id === metric)!.label)}
          {result.ratio !== null && (
            <b>{tr("{0}× expected", decimal(result.ratio, 2))}</b>
          )}
        </span>
        <Help label={tr("Study details for {0}", subject)}>
          {!study.intro && <strong>{period} </strong>}
          {study.topic && researchQuestion(measureById.get(study.topic)!) + " "}
          {!showEvidence && tr(result.text)}
          {result.kind === "deeper" &&
            tr(
              "The ratio compares the study period with the level assumed in pricing.",
            )}
          {result.kind === "event" &&
            " " +
              tr(
                "If losses stay high, study the product over at least four complete months. Analysts check whether the same risk stands out in both halves.",
              )}
          {pricing && " " + tr("Available for all products.")}
        </Help>
      </div>

      {showEvidence && <p>{tr(result.text)}</p>}
      {advice && <p>{tr(advice)}</p>}
    </>
  );
}
