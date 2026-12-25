import {
  Activity,
  ArrowRight,
  ChartNoAxesCombined,
  ClipboardCheck,
  CloudLightning,
  Files,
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
  studyMetrics,
  type Dim,
  type Finding,
  type Focus,
  type Study,
  type StudyMetric,
} from "../../engine/analytics";
import type { Game } from "../../engine/model";
import { measureById } from "../../engine/risk";
import {
  analysisPaused,
  featureProject,
  focusReady,
} from "../../engine/systems";
import { date, decimal } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { selectionLabel } from "./format";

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
          <li key={study.id} className="report running">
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
              {tr(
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
          study={study}
          open={open}
          ready={!study.result?.next || focusReady(g, study.result.next)}
        />
      ))}
    </ul>
  );
}

function Report({
  study,
  open,
  ready,
}: {
  study: Study;
  open: OpenStudy;
  ready: boolean;
}) {
  const result = study.result!;
  const { label, icon: Icon } =
    result.kind === "cause" && !result.measures.length
      ? { label: "Cause found · reprice", icon: ChartNoAxesCombined }
      : findings[result.kind];
  return (
    <li className={"report " + result.kind}>
      <div className="reportHeading">
        <span>
          <Icon size={16} />
          {tr(label)}
        </span>
        <time>{date(study.due)}</time>
      </div>
      <strong>
        <CarrierText>{selectionLabel(study.focus)}</CarrierText>
      </strong>
      {!study.intro && (
        <div className="reportMetric">
          {tr(studyMetrics.find((m) => m.id === study.metric)!.label)}
          {result.ratio !== null && (
            <span>{tr("{0}× expected", decimal(result.ratio, 2))}</span>
          )}
        </div>
      )}
      <details>
        <summary>{tr("Findings")}</summary>
        <p>{tr(result.text)}</p>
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
                {tr(measureById.get(id)?.name)}
              </span>
            ))}
          </div>
        )}{" "}
      </details>
      {result.measures.length > 0 && (
        <button
          type="button"
          onClick={() => open(blank(study.focus.line), undefined, study.metric)}
        >
          {tr("Review measures")} <ArrowRight size={15} />
        </button>
      )}
      {result.kind === "deeper" && result.next && (
        <button
          type="button"
          disabled={!ready}
          onClick={() =>
            open(result.next!, result.dim, study.metric, {
              from: study.from,
              to: study.to,
            })
          }
        >
          {ready
            ? tr("Follow the lead")
            : tr(
                "Needs the {0}",
                tr(featureProject("mart").name).toLowerCase(),
              )}
          {ready ? <ArrowRight size={15} /> : <LockKeyhole size={14} />}
        </button>
      )}
    </li>
  );
}
