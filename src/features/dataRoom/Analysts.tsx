import { useState, useEffect, useId, useRef } from "react";
import { Help } from "../../components/Help";
import { AnalystReports, type OpenStudy } from "./AnalystReports";
import { Advice } from "./Advice";
import { regionalAdvice } from "../../engine/analystAdvice";
import { costWatch } from "../../engine/bookRisk";
import { perils } from "../../engine/risk";
import { CarrierText } from "../../components/Carrier";
import {
  Activity,
  Banknote,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Crosshair,
  FlaskConical,
  Lightbulb,
  LockKeyhole,
  Megaphone,
  Percent,
  ScanLine,
  TriangleAlert,
  X,
} from "lucide-react";
import { Screen } from "../../lib/screens";
import { initiative } from "../../engine/initiatives";
import { suggest } from "../../engine/recommendations";
import { openPrevention, dispatch, go } from "../../stores/game";
import { introLine } from "../../engine/growth";
import { money, date, decimal, rounded } from "../../lib/format";
import { world, type Game } from "../../engine/model";
import {
  M,
  monthLabel,
  metricById,
  type StudyMetric,
  monthOf,
  period,
  blank,
  focusVec,
  openAlerts,
  runningStudies,
  sameFocus,
  studyMetrics,
  test,
  type Focus,
  type Study,
  type Month,
} from "../../engine/analytics";
import { studyDays, studySlots, partnerWork } from "../../engine/systems";
import { format, selectionLabel } from "./format";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export type DeskProps = {
  g: Game;
  months: Month[];
  focus: Focus;
  // The triangle and follow-up studies can specify their own report months.
  reported?: Pick<Study, "from" | "to"> | null;
  clear?: () => void;
  open: OpenStudy;
};

const sections = [
  ["Scan", ScanLine],
  ["Studies", FlaskConical],
  ["Advice", Lightbulb],
] as const;
const glyphs = { frequency: Activity, severity: Banknote, loss: Percent };
const labels = {
  frequency: "Claim freq.",
  severity: "Avg claim",
  loss: "Loss ratio",
};
const times = (n: number) => decimal(n, 2) + "×";
const days = (n: number) => tr("{0} days", n);
const stamp = (m: Month) => tr(monthLabel(m.m));

function StudyTerms({ g }: { g: Game }) {
  return (
    <div className="studyTerms">
      <span title={tr("Study fee")}>
        <Banknote size={15} />
        {money(g.p.studyFee)}
      </span>
      <span title={tr("Est. duration")}>
        <Clock3 size={14} />
        {days(studyDays(g))}
      </span>
    </div>
  );
}

export function Analysts(props: DeskProps) {
  const { g, reported, focus, clear } = props;
  const [tab, setTab] = useState(0);
  const id = useId();
  const body = useRef<HTMLDivElement>(null);
  const running = runningStudies(g),
    slots = studySlots(g),
    regions = regionalAdvice(g);
  const completed = g.studies.length - running.length;
  const selection = JSON.stringify([focus, reported, !!clear]);
  useEffect(() => {
    if (reported || clear) setTab(0);
    if (body.current) body.current.scrollTop = 0;
  }, [selection]);
  const open: OpenStudy = (...args) => {
    setTab(0);
    props.open(...args);
  };
  const help =
    tr(
      "Select a bar, a line or a matrix cell to point the analysts at it. Expected claims account for regular seasonal changes. Catastrophes and emerging risks can still push losses above expectations.",
    ) +
    " " +
    tr(
      "The white mark is the level assumed in pricing. Open a row for expected values. Amber flags a study opportunity. Portfolio alerts cover all products.",
    );
  return (
    <div className="analysts compactDesk">
      <h3>
        {tr("Analyst desk")}
        <Help label={tr("Analyst desk")}>{help}</Help>
      </h3>
      <div
        role="tablist"
        className="paneTabs"
        aria-label={tr("Analyst desk")}
        onKeyDown={(e) => {
          const i = (
            {
              ArrowLeft: (tab + 2) % 3,
              ArrowRight: (tab + 1) % 3,
              Home: 0,
              End: 2,
            } as Record<string, number>
          )[e.key];
          if (i === undefined) return;
          e.preventDefault();
          setTab(i);
          e.currentTarget.querySelectorAll("button")[i].focus();
        }}
      >
        {sections.map(([key, Icon], i) => {
          const count = i === 1 ? completed : i === 2 ? regions.length : 0;
          return (
            <button
              key={key}
              id={id + key}
              role="tab"
              aria-selected={i === tab}
              aria-controls={id + "body"}
              tabIndex={i === tab ? 0 : -1}
              onClick={() => setTab(i)}
            >
              <Icon size={17} />
              {tr(key)}{" "}
              {count > 0 && <span className="reportCount">{count}</span>}
              {i === 1 && running.length > 0 && !completed && (
                <i aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        key={tab}
        id={id + "body"}
        ref={body}
        tabIndex={0}
        aria-labelledby={id + sections[tab][0]}
      >
        {tab === 0 ? (
          <Scan {...props} open={open} running={running} slots={slots} />
        ) : tab === 1 ? (
          <>
            <div className="paneLabel">
              <span>{tr("studies running")}</span>
              {Math.min(running.length, slots)}/{slots}
            </div>
            {running.length > slots && (
              <p className="amber">
                {tr(` · ${running.length - slots} paused until staffed`)}
              </p>
            )}
            <AnalystReports g={g} running={running} slots={slots} open={open} />
            <div className="paneLabel">{tr("Per study")}</div>
            <StudyTerms g={g} />
            {partnerWork(g) > 0 && (
              <div className="paneLabel">
                {tr("Partner slots")}
                <b>{partnerWork(g)}</b>
              </div>
            )}
          </>
        ) : (
          <Advice {...props} open={open} regions={regions} />
        )}
      </div>
    </div>
  );
}

function Scan({
  g,
  months,
  focus,
  clear,
  open,
  running,
  slots,
}: DeskProps & { running: Study[]; slots: number }) {
  const [detail, setDetail] = useState<StudyMetric | null>(null);
  const [more, setMore] = useState(false);
  if (!g.teams[3].count)
    return (
      <div className="locked">
        <LockKeyhole size={18} />
        <p>{tr("Hire an analyst to unlock studies and risk measures.")}</p>
        <button
          type="button"
          className="secondary small"
          onClick={() => go(Screen.Workforce)}
        >
          {tr("Open workforce")}
        </button>
      </div>
    );

  const v = period(months, (m) => focusVec(m, focus));
  const alerts = openAlerts(g);
  const draft =
    months.length > 0 &&
    suggest(
      g,
      focus,
      (test(v, "severity")?.ratio ?? 0) > (test(v, "frequency")?.ratio ?? 0)
        ? "severity"
        : "frequency",
    );
  const starter = introLine(g);
  const busyDesk = running.length >= slots,
    broke = g.cash < g.p.studyFee;

  const limit = focus.line >= 0 ? 2 : 3;
  const count = v[M.claims];
  const subject = selectionLabel(focus);
  const watch = costWatch(g);
  const inHouse = new Set<number>();
  const delegated = new Set<number>();
  if (watch.length)
    for (const id of g.book)
      (g.contracts[id].settles ? delegated : inHouse).add(g.agents[id].line);
  return (
    <>
      {watch.length > 0 && (
        <section>
          <div className="paneLabel">
            {tr("Rising claim costs")}
            <Help label={tr("Rising claim costs")}>
              {tr(
                "These temporary increases affect ordinary claims. Study the whole product using recent average claims. For a year, your handlers can avoid 70% of the increase. Review partner books for delegated claims. Pricing and prevention also help.",
              )}
            </Help>
          </div>
          {watch.map((w) => {
            const busy = running.some(
              (s) =>
                s.metric === "severity" && sameFocus(s.focus, w.order.focus),
            );
            return (
              <div key={w.line} className="costSignal">
                <div>
                  <b>{tr(world.lines[w.line])}</b> ·{" "}
                  {tr(perils[w.line][w.peril])}{" "}
                  <strong className="amber">
                    +{decimal(w.extra * 100, 1)}%
                  </strong>
                  {inHouse.has(w.line) && (
                    <small>
                      {w.until > g.day
                        ? g.teams[1].count
                          ? tr(
                              "In-house +{0}% · Benchmark until {1}",
                              decimal(w.extra * 30, 1),
                              date(w.until - 1),
                            )
                          : tr("Hire a claims handler to use the benchmark.")
                        : tr(
                            "{0} claims · {1} – {2}",
                            rounded(w.claims),
                            tr(monthLabel(w.order.from)),
                            tr(monthLabel(w.order.to)),
                          )}
                    </small>
                  )}
                  {delegated.has(w.line) && (
                    <button
                      className="link"
                      onClick={() => go(Screen.Partners)}
                    >
                      {tr("Review delegated claims in Partners")}
                    </button>
                  )}
                </div>
                {inHouse.has(w.line) && w.until <= g.day && (
                  <button
                    className="secondary small"
                    disabled={busy || busyDesk || broke || w.claims < 5}
                    onClick={() => dispatch(w.order)}
                  >
                    {busy
                      ? tr("In progress")
                      : w.claims < 5
                        ? tr("Needs 5 claims")
                        : tr("Study · {0}", money(g.p.studyFee))}
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}
      <section aria-label={tr("Selected area")}>
        <div className="focusLabel">
          <Crosshair size={16} />
          <b>
            <CarrierText>{subject}</CarrierText>
          </b>
          {draft && (
            <button
              title={
                tr("Create campaign ·") + " " + tr(initiative[draft.key].name)
              }
              aria-label={tr("Create campaign")}
              onClick={() => openPrevention(draft)}
            >
              <Megaphone size={15} />
            </button>
          )}
          {clear && (
            <button
              title={tr("Clear")}
              aria-label={tr("Clear")}
              onClick={clear}
            >
              <X size={15} />
            </button>
          )}
        </div>
        {months.length > 0 && (
          <>
            <div className="scanDates">
              {stamp(months[0])}
              {months.length > 1 && " – " + stamp(months.at(-1)!)}
            </div>
            <div className="scanStats">
              <div>
                <span>{tr("Claims")}</span>
                <strong>{rounded(count)}</strong>
              </div>
              <div title={money(v[M.claimed])}>
                <span>{tr("Claims cost")}</span>
                <strong>{money(v[M.claimed], v[M.claimed] >= 10000)}</strong>
              </div>
            </div>
            {count < 8 && (
              <div className="scanHint">
                <TriangleAlert size={13} />
                {tr("Need 8 claims")}
              </div>
            )}
            <div className="paneLabel">
              <span>{tr("Vs expected")}</span>
              <span className="targetKey">1×</span>
            </div>
            {studyMetrics.map(({ id, label, question }) => {
              const metric = metricById(id);
              const result = test(v, id);
              const Icon = glyphs[id];
              const active = detail === id;
              const hot = result?.significant;
              const busy = running.find(
                (s) => s.metric === id && sameFocus(focus, s.focus),
              );
              const fmt = (n: number | null | undefined) =>
                format(metric.unit, n);
              const status = busy
                ? tr("In progress")
                : count < 8
                  ? tr("Need 8 claims")
                  : !result
                    ? tr("Too few claims to judge")
                    : hot
                      ? tr("Above expectations")
                      : tr("Within normal range");
              return (
                <div
                  key={id}
                  className="scanMetric"
                  data-hot={!!hot}
                  data-valid={!!result && count >= 8}
                >
                  <button
                    aria-expanded={active}
                    onClick={() => setDetail(active ? null : id)}
                    title={tr(label) + " · " + status}
                  >
                    <span className="scanName">
                      <Icon size={15} />
                      {tr(labels[id])}
                      <ChevronDown size={13} />
                    </span>
                    <span className="scanNumbers">
                      <strong>{fmt(metric.value(v))}</strong>
                      <span>
                        {hot && <TriangleAlert size={13} />}
                        {result ? times(result.ratio) : "—"}
                      </span>
                    </span>
                    <span className="scanTrack" aria-hidden="true">
                      {result && (
                        <i
                          style={{
                            width: Math.min(100, result.ratio * 50) + "%",
                          }}
                        />
                      )}
                    </span>
                  </button>
                  {active && (
                    <div className="scanBreakdown">
                      <span>
                        {tr("Expected")} <b>{fmt(result?.expected)}</b>
                      </span>
                      <span>
                        {busy ? (
                          <Clock3 size={13} />
                        ) : hot || count < 8 ? (
                          <TriangleAlert size={13} />
                        ) : (
                          <Check size={14} />
                        )}
                        {status}
                      </span>
                      {hot && !busy && <StudyTerms g={g} />}
                    </div>
                  )}
                  {busy ? (
                    <div className="scanHint">
                      <Clock3 size={13} />
                      {tr("Due {0}", date(busy.due))}
                    </div>
                  ) : (
                    hot && (
                      <button
                        className="deskAction"
                        aria-label={tr(question)}
                        disabled={busyDesk || broke}
                        title={
                          busyDesk
                            ? tr("Analysts have no time for another study")
                            : broke
                              ? tr("Not enough cash")
                              : tr(label) +
                                " · " +
                                money(g.p.studyFee) +
                                " · " +
                                days(studyDays(g))
                        }
                        onClick={() =>
                          dispatch({
                            kind: "study",
                            focus,
                            metric: id,
                            from: months[0].m,
                            to: months.at(-1)!.m,
                          })
                        }
                      >
                        <FlaskConical size={14} />
                        {busyDesk
                          ? tr("Analysts busy")
                          : broke
                            ? tr("Insufficient cash")
                            : tr("Start study") +
                              " · " +
                              money(g.p.studyFee, true)}
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </>
        )}
      </section>
      {starter >= 0 && (
        <section className="deskItem firstReview">
          <details>
            <summary>
              {tr("First review ·")} {tr(world.lines[starter])}
            </summary>
            <p>{tr("Unlock proof of purchase in Risk measures.")}</p>
          </details>
          <StudyTerms g={g} />
          <button
            type="button"
            className="deskAction"
            disabled={busyDesk || broke}
            onClick={() =>
              dispatch({
                kind: "study",
                intro: true,
                focus: blank(starter),
                metric: "frequency",
                from: 0,
                to: monthOf(g.day),
              })
            }
          >
            {tr(
              busyDesk
                ? "Analysts busy"
                : broke
                  ? "Insufficient cash"
                  : "Start review",
            )}{" "}
          </button>
        </section>
      )}
      {!!alerts.length && (
        <>
          <div className="paneLabel">
            <span>{tr("Portfolio alerts")}</span>
            <span>{tr("6 mo")}</span>
          </div>
          {alerts.slice(0, more ? alerts.length : limit).map((a) => {
            const Icon = glyphs[a.metric];
            const label =
              tr(world.lines[a.line]) +
              " · " +
              tr(metricById(a.metric).label) +
              " · " +
              times(a.ratio);
            return (
              <div className="deskAlert" key={a.line + a.metric}>
                <button
                  title={label}
                  aria-label={label}
                  className="signalRow"
                  onClick={() => open(blank(a.line), "object", a.metric)}
                >
                  <Icon size={14} />
                  <span>{tr(world.lines[a.line])}</span>
                  <b>{times(a.ratio)}</b>
                  <ChevronRight size={13} />
                </button>
                <button
                  aria-label={tr("Create campaign ·") + " " + label}
                  title={tr("Create campaign")}
                  onClick={() => {
                    const plan = suggest(g, blank(a.line), a.metric);
                    if (plan) openPrevention(plan);
                  }}
                >
                  <Megaphone size={14} />
                </button>
              </div>
            );
          })}
          {alerts.length > limit && (
            <button
              className="deskMore"
              aria-expanded={more}
              onClick={() => setMore(!more)}
            >
              {more ? tr("Show less") : tr("Show all {0}", alerts.length)}
              <ChevronDown size={13} />
            </button>
          )}
        </>
      )}
    </>
  );
}
