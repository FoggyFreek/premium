import { useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Banknote,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Crosshair,
  FileCheck2,
  FlaskConical,
  Lightbulb,
  LockKeyhole,
  MapPin,
  Megaphone,
  MonitorCog,
  Percent,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
  X,
} from "lucide-react";
import { Help } from "../../src/components/Help";
import {
  M,
  blank,
  focusVec,
  metricById,
  monthLabel,
  openAlerts,
  period,
  runningStudies,
  sameFocus,
  studyMetrics,
  test,
} from "../../src/engine/analytics";
import {
  regionalAdvice,
  projectAdvice,
  studyLeads,
} from "../../src/engine/analystAdvice";
import { world } from "../../src/engine/model";
import { measureById, perils } from "../../src/engine/risk";
import {
  discoveriesNeeded,
  projects,
  studyDays,
  studySlots,
  weeksOf,
} from "../../src/engine/systems";
import { city, date, decimal, money, pct, rounded } from "../../src/lib/format";
import { translator } from "../../src/lib/i18n";
import { format, selectionLabel } from "../../src/features/dataRoom/format";
import {
  dispatch,
  openPrevention,
  reviewProduct,
  reviewProject,
} from "./previewStore";
import "./analystPane.css";

const tr = translator("dataRoom");
const sections = [
  ["Scan", ScanLine],
  ["Studies", FlaskConical],
  ["Advice", Lightbulb],
];
const glyphs = { frequency: Activity, severity: Banknote, loss: Percent };
const labels = {
  frequency: "Claim freq.",
  severity: "Avg claim",
  loss: "Loss ratio",
};
const times = (n) => decimal(n, 2) + "×";
const days = (n) => tr("{0} days", n);
const stamp = (m) => tr(monthLabel(m.m));

function StudyTerms({ g }) {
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

function Scan({ g, months, focus, clear, open, running, slots }) {
  const [detail, setDetail] = useState(null);
  const [more, setMore] = useState(false);
  const v = period(months, (m) => focusVec(m, focus));
  const alerts = openAlerts(g);
  const limit = focus.line >= 0 ? 2 : 3;
  const count = v[M.claims];
  const subject = selectionLabel(focus);
  return (
    <>
      <div className="focusLabel">
        <Crosshair size={16} />
        <b>{subject}</b>
        {focus.line >= 0 && (
          <button
            title={tr("Create campaign")}
            aria-label={tr("Create campaign")}
            onClick={openPrevention}
          >
            <Megaphone size={15} />
          </button>
        )}
        {clear && (
          <button title={tr("Clear")} aria-label={tr("Clear")} onClick={clear}>
            <X size={15} />
          </button>
        )}
      </div>
      <div className="scanDates">
        {stamp(months[0])}
        {months.length > 1 && " – " + stamp(months.at(-1))}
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
      {studyMetrics.map(({ id, label }) => {
        const metric = metricById(id);
        const result = test(v, id);
        const Icon = glyphs[id];
        const active = detail === id;
        const hot = result?.significant;
        const busy = running.find(
          (s) => s.metric === id && sameFocus(focus, s.focus),
        );
        const fmt = (n) => format(metric.unit, n);
        const status = busy
          ? tr("In progress")
          : count < 8
            ? tr("Need 8 claims")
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
                    style={{ width: Math.min(100, result.ratio * 50) + "%" }}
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
                  disabled={running.length >= slots || g.cash < g.p.studyFee}
                  title={
                    tr(label) +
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
                      to: months.at(-1).m,
                    })
                  }
                >
                  <FlaskConical size={14} />
                  {tr("Start study")} · {money(g.p.studyFee, true)}
                </button>
              )
            )}
          </div>
        );
      })}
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
              <button
                key={a.line + a.metric}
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

function Studies({ g, open, running, slots }) {
  const completed = g.studies
    .filter((s) => s.done)
    .sort((a, b) => b.due - a.due);
  return (
    <>
      <div className="paneLabel">
        <span>{tr("In progress")}</span>
        {running.length}/{slots}
      </div>
      {running.map((s) => {
        const progress = (g.day - s.day) / (s.due - s.day);
        return (
          <div key={s.id} className="deskItem">
            <strong>{selectionLabel(s.focus)}</strong>
            <div className="itemMeta">
              {tr(labels[s.metric])}
              <b>{rounded(progress * 100)}%</b>
            </div>
            <progress
              value={progress}
              max={1}
              aria-label={selectionLabel(s.focus)}
            />
            <div className="itemMeta" title={date(s.due)}>
              <Clock3 size={14} />
              {tr("{0} left", days(s.due - g.day))}
            </div>
          </div>
        );
      })}
      <div className="paneLabel">
        <span>{tr("Reports")}</span>
        {completed.length}
      </div>
      {completed.map(({ id, focus, metric, due, result }) => (
        <div key={id} className="deskItem">
          <div className="itemMeta">
            <FileCheck2 size={15} />
            {date(due)}
          </div>
          <strong>{selectionLabel(focus)}</strong>
          <div className="itemMeta">
            {tr(labels[metric])}
            <b>{times(result.ratio)}</b>
          </div>
          <details>
            <summary>{tr("Findings")}</summary>
            <p>{tr(result.text)}</p>
            {result.measures.map((key) => (
              <p key={key}>{tr(measureById.get(key).name)}</p>
            ))}
          </details>
          <button
            className="subAction"
            onClick={() => open(blank(focus.line), undefined, metric)}
          >
            <ShieldCheck size={15} />
            {tr("Review measures")}
          </button>
        </div>
      ))}
      <div className="paneLabel">{tr("Per study")}</div>
      <StudyTerms g={g} />
    </>
  );
}

function Advice({ g, months, focus, open, regions }) {
  const leads = studyLeads(g, months, focus.line);
  const work = projectAdvice(g);
  const next = projects.find((p) => discoveriesNeeded(g, p) > 0);
  return (
    <>
      <div className="paneLabel">{tr("Regional price checks")}</div>
      {regions.map((a) => (
        <div className="deskItem" key={a.line + "-" + a.area}>
          <button
            className="regionLink"
            title={tr("Inspect province")}
            onClick={() =>
              open(
                { ...blank(a.line), area: a.area, partner: 0 },
                "province",
                "loss",
              )
            }
          >
            <MapPin size={15} />
            <strong>
              {tr(world.lines[a.line])} · {city(a.area)}
            </strong>
            <ArrowUpRight size={15} />
          </button>
          <div className="itemMeta">
            {tr("Claims")}
            <b>{rounded(a.claims)}</b>
          </div>
          <div className="itemMeta">
            {tr("Loss ratio")}
            <b className="amber">{pct(a.ratio * 100)}</b>
          </div>
          <details>
            <summary>{tr("Own book")}</summary>
            <p>
              {tr("Claims cost")} · {money(a.loss)}
            </p>
            <p>
              {tr("Earned premium")} · {money(a.earned)}
            </p>
          </details>
          <button
            className="deskAction"
            onClick={() => reviewProduct(a.line, a.area)}
          >
            {tr("Review +{0}%", Math.round(100 * (a.target - 1)))}
            <ArrowUpRight size={14} />
          </button>
        </div>
      ))}
      {!regions.length && <p>{tr("No persistent pricing gaps.")}</p>}
      {!!leads.length && (
        <>
          <div className="paneLabel">{tr("Perils worth investigating")}</div>
          {leads.slice(0, 4).map(({ focus: f, metric, ratio }) => (
            <button
              className="signalRow"
              key={f.line + "-" + f.peril}
              onClick={() => open(f, "peril", metric)}
            >
              <TriangleAlert size={13} />
              <span>
                {tr(world.lines[f.line])} · {tr(perils[f.line][f.peril])}
              </span>
              <b>{times(ratio)}</b>
              <ChevronRight size={13} />
            </button>
          ))}
        </>
      )}
      <details className="deskProjects">
        <summary>
          <MonitorCog size={15} />
          {tr("ICT recommendations")}
          <b>{work.length + Number(!!next)}</b>
          <ChevronDown size={13} />
        </summary>
        {work.map(({ project }) => (
          <button
            key={project.id}
            className="projectLink"
            onClick={() => reviewProject(project.id)}
          >
            <MonitorCog size={15} />
            <span>{tr(project.name)}</span>
            <ChevronRight size={13} />
            <span
              title={tr("{0} developer-weeks", decimal(weeksOf(g, project), 1))}
            >
              {money(project.cost, true)} ·{" "}
              {tr("{0} wk", decimal(weeksOf(g, project), 1))}
            </span>
          </button>
        ))}
        {next && (
          <button
            className="projectLink"
            onClick={() => reviewProject(next.id)}
            title={tr("See requirements")}
          >
            <LockKeyhole size={15} />
            <span>{tr(next.name)}</span>
            <ChevronRight size={13} />
            <span>{tr("{0}/{1} discoveries", g.insights, next.insights)}</span>
          </button>
        )}
      </details>
    </>
  );
}

export function AnalystPane(props) {
  const { g, reported } = props;
  const [tab, setTab] = useState(0);
  useEffect(() => {
    if (reported) setTab(0);
  }, [reported]);
  const running = runningStudies(g),
    slots = studySlots(g),
    regions = regionalAdvice(g);
  function navigate(e) {
    const i = {
      ArrowLeft: (tab + 2) % 3,
      ArrowRight: (tab + 1) % 3,
      Home: 0,
      End: 2,
    }[e.key];
    if (i === undefined) return;
    e.preventDefault();
    setTab(i);
    e.currentTarget.children[i].focus();
  }
  const Panel = [Scan, Studies, Advice][tab];
  return (
    <div className="compactDesk">
      <h3>
        {tr("Analyst desk")}
        <Help label={tr("Analyst desk")}>
          {tr(
            "The white mark is the level assumed in pricing. Open a row for expected values. Amber flags a study opportunity. Portfolio alerts cover all products.",
          )}
        </Help>
      </h3>
      <div
        className="paneTabs"
        role="tablist"
        aria-label={tr("Analyst desk")}
        onKeyDown={navigate}
      >
        {sections.map(([key, Icon], i) => (
          <button
            key={key}
            id={"desk-tab-" + i}
            role="tab"
            aria-selected={i === tab}
            aria-controls="desk-body"
            tabIndex={i === tab ? 0 : -1}
            onClick={() => setTab(i)}
          >
            <Icon size={17} />
            {tr(key)}
            {i === 2 && !!regions.length && <i aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        key={tab}
        id="desk-body"
        tabIndex={0}
        aria-labelledby={"desk-tab-" + tab}
      >
        <Panel
          {...props}
          key={JSON.stringify([props.focus, reported])}
          running={running}
          slots={slots}
          regions={regions}
          open={(...args) => {
            setTab(0);
            props.open(...args);
          }}
        />
      </div>
    </div>
  );
}
