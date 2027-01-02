import { useState, useEffect, useId, useRef } from "react";
import { Help } from "../../components/Help";
import { AnalystReports, type OpenStudy } from "./AnalystReports";
import { Advice } from "./Advice";
import { studyPlan, regionalAdvice } from "../../engine/analystAdvice";
import { costWatch } from "../../engine/bookRisk";
import { measureById, perils, LOCAL_PRICING } from "../../engine/risk";
import { pricingStudy } from "../../engine/pricingResearch";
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
import { openPrevention, dispatch, go, reviewProduct } from "../../stores/game";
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
import {
  hasFeature,
  studyDays,
  studySlots,
  partnerWork,
} from "../../engine/systems";
import { format, selectionLabel } from "./format";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export type DeskProps = {
  g: Game;
  byProvince?: boolean;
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
const studyActions = {
  frequency: "Investigate frequency",
  severity: "Investigate claim size",
  loss: "Investigate losses",
};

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
  const [requestedStudy, setRequestedStudy] = useState<number>();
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
      "The white mark is the level assumed in pricing. Open a row for expected values. Amber means claims are above expectations. Portfolio alerts cover all products.",
    );
  return (
    <div className="analysts compactDesk">
      <h3>
        {tr("Analyst desk")}
        <Help label={tr("Analyst desk")}>
          {tab === 1
            ? tr(
                "Open a study to see the finding and next steps. The ratio compares the result with your pricing assumptions. Older studies keep their original report periods.",
              )
            : help}
        </Help>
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
          setRequestedStudy(undefined);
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
              onClick={() => {
                setRequestedStudy(undefined);
                setTab(i);
              }}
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
          <Scan
            {...props}
            open={open}
            running={running}
            slots={slots}
            viewReport={(id) => {
              setRequestedStudy(id);
              setTab(1);
            }}
          />
        ) : tab === 1 ? (
          <>
            <div className="paneLabel">
              <span>{tr("studies running")}</span>
              {Math.min(running.length, slots)}/{slots}
            </div>
            {running.length > slots && (
              <p className="amber">
                {tr("{0} paused until staffed", running.length - slots)}
              </p>
            )}
            <AnalystReports
              g={g}
              running={running}
              slots={slots}
              open={open}
              initialStudy={requestedStudy}
            />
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
  byProvince,
  months,
  reported,
  focus,
  clear,
  open,
  running,
  slots,
  viewReport,
}: DeskProps & {
  running: Study[];
  slots: number;
  viewReport: (id: number) => void;
}) {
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
  const showPricing =
    !g.unlocked.includes(LOCAL_PRICING) &&
    (byProvince || focus.area >= 0 || focus.multi?.province);
  const compare = showPricing && pricingStudy(months, focus);
  const matching = g.studies.filter(
    (s) =>
      !s.intro &&
      s.from === months[0]?.m &&
      s.to === months.at(-1)?.m &&
      sameFocus(s.focus, focus) &&
      !(s.result?.kind === "deeper" && !s.result.next && hasFeature(g, "mart")),
  );
  const lead =
    reported &&
    g.studies.findLast(
      (s) =>
        s.result?.next &&
        sameFocus(s.result.next, focus) &&
        s.from === reported.from &&
        s.to === reported.to,
    );
  const { best, paid, risk, followUp, inProgress, regional } = studyPlan(
    g,
    focus,
    v,
    months,
  );
  const current = inProgress ?? followUp ?? matching.at(-1);
  const discovery = risk?.complete
    ? g.studies.findLast(
        (s) => s.result?.measures.length && sameFocus(s.focus, focus),
      )
    : current;
  const unlocked = discovery?.result?.measures.map((id) => (
    <span key={id}>
      {tr("Unlocked · {0}", tr(measureById.get(id)?.name ?? id))}
    </span>
  ));
  const closed =
    risk &&
    !best &&
    !current &&
    (lead || studyMetrics.some(({ id }) => test(v, id)?.significant));
  const goal =
    focus.line < 0
      ? tr("Find the product driving the increase.")
      : focus.peril < 0
        ? tr("Find which peril accounts for the increase.")
        : focus.segment < 0 && hasFeature(g, "mart")
          ? tr("Check whether one object type drives the increase.")
          : tr("Confirm the cause and look for a risk measure.");
  function studyButton(id: StudyMetric, recommended: boolean) {
    const { label, question } = studyMetrics.find((m) => m.id === id)!;
    const busy = running.some(
      (s) => s.metric === id && sameFocus(focus, s.focus),
    );
    return (
      <button
        data-study={id}
        className={"deskAction" + (recommended ? "" : " alternativeStudy")}
        aria-label={tr(question) + " · " + money(g.p.studyFee)}
        disabled={busy || busyDesk || broke}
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
        {busy || busyDesk
          ? tr("Analysts busy")
          : broke
            ? tr("Insufficient cash")
            : tr(studyActions[id]) + " · " + money(g.p.studyFee, true)}
      </button>
    );
  }
  const watch = costWatch(g);
  const inHouse = new Set<number>();
  const delegated = new Set<number>();
  if (watch.length)
    for (const id of g.book)
      (g.contracts[id].settles ? delegated : inHouse).add(g.agents[id].line);
  return (
    <>
      {!lead && watch.length > 0 && (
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
            {showPricing && (
              <div className="scanGuide">
                <strong>
                  {tr("City and outskirts prices")}
                  <Help label={tr("City and outskirts prices")}>
                    {tr(
                      "Compare provinces with at least 8 claims each. A difference of 20% or more in claim frequency, average claim or loss ratio unlocks separate city and outskirts prices for all products.",
                    )}
                  </Help>
                </strong>
                {!compare ? (
                  <span>{tr("No qualifying difference yet.")}</span>
                ) : (
                  <>
                    <span>{selectionLabel(compare.focus)}</span>
                    <span>
                      {tr(
                        studyMetrics.find((m) => m.id === compare.metric)!
                          .label,
                      )}
                    </span>
                    {running.some(
                      (s) =>
                        sameFocus(s.focus, compare.focus) &&
                        s.metric === compare.metric,
                    ) ? (
                      <span>{tr("In progress")}</span>
                    ) : (
                      <button
                        className="deskAction"
                        data-study="provinces"
                        disabled={busyDesk || broke}
                        onClick={() => dispatch(compare)}
                      >
                        {tr("Compare provinces")} <b>{money(g.p.studyFee)}</b>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
            {(current || best || lead || closed || risk?.complete) && (
              <div className="scanGuide" aria-live="polite">
                {risk?.complete ? (
                  <>
                    <strong>{tr("All measures discovered")}</strong>
                    {unlocked}
                    <span>
                      {tr(
                        "{0} of {1} in your policy terms.",
                        rounded(risk.applied.length),
                        rounded(risk.known.length),
                      )}
                    </span>
                    <span>
                      {risk.applied.length === risk.known.length
                        ? tr(
                            "Another study won’t unlock anything. Check adoption at renewal and review pricing if losses stay high.",
                          )
                        : tr(
                            "Another study won’t unlock anything. Compare the available measures and decide which to apply.",
                          )}
                    </span>
                    <button
                      className="link"
                      onClick={() => open(blank(focus.line), undefined, "loss")}
                    >
                      {tr("Review measures")} <ChevronRight size={14} />
                    </button>
                    {risk.applied.length === risk.known.length && (
                      <button
                        className="link"
                        onClick={() => reviewProduct(focus.line)}
                      >
                        {tr("Review pricing")} <ChevronRight size={14} />
                      </button>
                    )}
                  </>
                ) : current ? (
                  <>
                    <strong>
                      {current.done
                        ? tr("Study complete · {0}", date(current.due))
                        : tr("Due {0}", date(current.due))}
                    </strong>
                    {current.result &&
                      (unlocked?.length ? (
                        unlocked
                      ) : (
                        <span>{tr(current.result.text)}</span>
                      ))}
                    {current.done && current === followUp && (
                      <span>
                        {tr(
                          "This risk is confirmed. Choose a follow-up question in the report instead of repeating the study.",
                        )}
                      </span>
                    )}
                    <button
                      className="link"
                      onClick={() => viewReport(current.id)}
                    >
                      {current.done
                        ? tr("View findings and next steps")
                        : tr("Track study")}
                      <ChevronRight size={14} />
                    </button>
                  </>
                ) : closed ? (
                  <>
                    <strong>{tr("No new measure from this study")}</strong>
                    {regional ? (
                      <span>
                        {tr(
                          "Losses are concentrated in one province. Check at least four complete months. The risk must stand out in both halves.",
                        )}
                      </span>
                    ) : (
                      <span>
                        {tr(
                          "The current figures don’t support another measure. Review your terms or pricing.",
                        )}
                      </span>
                    )}
                    {!!risk.known.length && (
                      <button
                        className="link"
                        onClick={() =>
                          open(blank(focus.line), undefined, "loss")
                        }
                      >
                        {tr("Review measures")} <ChevronRight size={14} />
                      </button>
                    )}
                    {g.products[focus.line] && (
                      <button
                        className="link"
                        onClick={() => reviewProduct(focus.line)}
                      >
                        {tr("Review pricing")} <ChevronRight size={14} />
                      </button>
                    )}
                  </>
                ) : best ? (
                  <>
                    {lead && (
                      <span>
                        {tr("Lead from {0}", selectionLabel(lead.focus))}
                      </span>
                    )}
                    <strong>{goal}</strong>
                    <span>
                      {best.metric === "frequency"
                        ? tr(
                            "Claims occur {0} as often as expected. Investigate frequency first.",
                            times(best.ratio),
                          )
                        : best.metric === "severity"
                          ? tr(
                              "Claims cost {0} the expected amount on average. Investigate claim size first.",
                              times(best.ratio),
                            )
                          : tr(
                              "Losses are {0} the expected amount. Investigate the loss ratio first.",
                              times(best.ratio),
                            )}
                    </span>
                    {lead && studyButton(best.metric, true)}
                    <small>
                      {tr(
                        "One study can unlock one measure. Check Studies for the result.",
                      )}
                    </small>
                  </>
                ) : (
                  <span>
                    {tr(
                      "The signal has faded. Check a longer period or another selection.",
                    )}
                  </span>
                )}
              </div>
            )}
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
            {studyMetrics.map(({ id, label }) => {
              const metric = metricById(id);
              const result = test(v, id);
              const Icon = glyphs[id];
              const active = detail === id;
              const hot = result?.significant;
              const prior = matching.findLast((s) => s.done && s.metric === id);
              const recommended = !current && best?.metric === id;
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
                      {paid.has(id) && !busy && !prior && <StudyTerms g={g} />}
                    </div>
                  )}
                  {busy ? (
                    <div className="scanHint">
                      <Clock3 size={13} />
                      {tr("Due {0}", date(busy.due))}
                    </div>
                  ) : prior ? (
                    <button
                      className="link"
                      onClick={() => viewReport(prior.id)}
                    >
                      {tr("View findings")} <ChevronRight size={14} />
                    </button>
                  ) : (
                    paid.has(id) &&
                    (!lead || (!recommended && active)) &&
                    studyButton(id, recommended)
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
