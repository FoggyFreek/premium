import { useId, useState } from "react";
import { AnalystReports } from "./AnalystReports";
import { Advice } from "./Advice";
import { regionalAdvice } from "../../engine/analystAdvice";
import { CarrierText } from "../../components/Carrier";
import {
  Files,
  Crosshair,
  FlaskConical,
  LockKeyhole,
  TriangleAlert,
} from "lucide-react";
import { Screen } from "../../lib/screens";
import { initiative } from "../../engine/initiatives";
import { suggest } from "../../engine/recommendations";
import { openPrevention, dispatch, go } from "../../stores/game";
import { introLine } from "../../engine/growth";
import { money, pct, date, decimal, city } from "../../lib/format";
import { world, type Game } from "../../engine/model";
import {
  M,
  monthLabel,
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
  type StudyMetric,
  type Dim,
  type Month,
} from "../../engine/analytics";
import { studyDays, studySlots, partnerWork } from "../../engine/systems";
import { Box } from "./Box";
import { selectionLabel } from "./format";
import { translator } from "../../lib/i18n";

const tr = translator("dataRoom");

export type DeskProps = {
  g: Game;
  months: Month[];
  focus: Focus | null;
  clear?: () => void;
  open: (f: Focus, dim: Dim | undefined, metric: StudyMetric) => void;
};

const tabs = ["Research", "Reports", "Advice"] as const;
type DeskTab = (typeof tabs)[number];

export function Analysts(props: DeskProps) {
  const { g, open } = props;
  const id = useId();
  const [active, setActive] = useState<DeskTab>("Research");
  const running = runningStudies(g);
  const regions = regionalAdvice(g);
  const slots = studySlots(g);
  const completed = g.studies.length - running.length;
  const help = tr(
    "Select a bar, a line or a matrix cell to point the analysts at it. Expected claims account for regular seasonal changes. Catastrophes and emerging risks can still push losses above expectations.",
  );

  return (
    <Box
      title={tr("Analyst desk")}
      help={help}
      className="signals analysts"
      aside={
        <>
          {g.teams[3].count > 0 && (
            <small>
              {Math.min(running.length, slots)}/{slots} {tr("studies running")}
              {tr(
                running.length > slots &&
                  ` · ${running.length - slots} paused until staffed`,
              )}
            </small>
          )}
          <div
            role="tablist"
            className="deskTabs"
            aria-label={tr("Analyst desk")}
            onKeyDown={(event) => {
              let next: DeskTab;
              switch (event.key) {
                case "ArrowLeft":
                case "ArrowRight":
                  next =
                    tabs[
                      (tabs.indexOf(active) +
                        (event.key === "ArrowRight" ? 1 : tabs.length - 1)) %
                        tabs.length
                    ];
                  break;
                case "Home":
                  next = "Research";
                  break;
                case "End":
                  next = "Advice";
                  break;
                default:
                  return;
              }
              event.preventDefault();
              setActive(next);
              event.currentTarget
                .querySelectorAll("button")
                [tabs.indexOf(next)].focus();
            }}
          >
            {tabs.map((tab) => {
              const Icon =
                tab === "Research"
                  ? FlaskConical
                  : tab === "Advice"
                    ? Crosshair
                    : Files;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  id={id + tab}
                  aria-selected={active === tab}
                  aria-controls={id + tab + "Panel"}
                  tabIndex={active === tab ? 0 : -1}
                  onClick={() => setActive(tab)}
                >
                  <Icon size={15} />
                  {tr(tab)}{" "}
                  {tab === "Advice" && regions.length > 0 && (
                    <span className="reportCount">{regions.length}</span>
                  )}
                  {tab === "Reports" && completed > 0 && (
                    <span className="reportCount">{completed}</span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      }
    >
      {tabs.map((tab) => (
        <div
          key={tab}
          role="tabpanel"
          id={id + tab + "Panel"}
          aria-labelledby={id + tab}
          tabIndex={0}
          hidden={active !== tab}
        >
          {active === tab &&
            (tab === "Research" ? (
              <>
                {!!regions.length && (
                  <button
                    className="priceLead"
                    type="button"
                    onClick={() => setActive("Advice")}
                  >
                    <TriangleAlert size={15} />
                    {tr(
                      "Check {0} pricing in {1} · {2} loss ratio",
                      tr(world.lines[regions[0].line]),
                      city(regions[0].area),
                      pct(100 * regions[0].ratio),
                    )}
                  </button>
                )}
                <Research {...props} running={running} slots={slots} />
              </>
            ) : tab === "Advice" ? (
              <Advice
                {...props}
                regions={regions}
                open={(f, d, m) => {
                  open(f, d, m);
                  setActive("Research");
                }}
              />
            ) : (
              <AnalystReports
                g={g}
                running={running}
                slots={slots}
                open={(focus, dim, metric) => {
                  open(focus, dim, metric);
                  if (dim) setActive("Research");
                }}
              />
            ))}
        </div>
      ))}
    </Box>
  );
}

function Research({
  g,
  months,
  focus,
  clear,
  open,
  running,
  slots,
}: DeskProps & { running: Study[]; slots: number }) {
  if (!g.teams[3].count)
    return (
      <div className="locked">
        <LockKeyhole size={18} />
        <p>
          {tr(
            "Hire an actuarial / data analyst. Analysts compare claims with your pricing basis, study the areas you point out and find the risk measures that fix them.",
          )}
        </p>
        <button
          type="button"
          className="secondary small"
          onClick={() => go(Screen.Workforce)}
        >
          {tr("Open workforce")}
        </button>
      </div>
    );
  const days = studyDays(g);
  const v =
    focus && months.length ? period(months, (m) => focusVec(m, focus)) : null;
  const alerts = openAlerts(g);
  const draft =
    focus &&
    v &&
    suggest(
      g,
      focus,
      (test(v, "severity")?.ratio ?? 0) > (test(v, "frequency")?.ratio ?? 0)
        ? "severity"
        : "frequency",
    );
  const starter = introLine(g);
  const busy = running.length >= slots,
    broke = g.cash < g.p.studyFee;

  return (
    <>
      {partnerWork(g) > 0 && (
        <p className="muted">
          {tr("Study slots reserved for partner analysis ·")} {partnerWork(g)}
        </p>
      )}
      {starter >= 0 && (
        <section className="decisionPreview">
          <strong>
            {tr("First review ·")} {tr(world.lines[starter])}
          </strong>
          <p>
            {tr(
              "Review your largest active product and unlock proof of purchase. You can apply it in Risk measures when the report arrives.",
            )}
          </p>
          <button
            type="button"
            className="primary small"
            disabled={busy || broke}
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
              busy
                ? "Analysts busy"
                : broke
                  ? "Insufficient cash"
                  : "Start review",
            )}{" "}
            · {days} {tr("days ·")} {money(g.p.studyFee)}
          </button>
        </section>
      )}
      <section className="studyFocus" aria-label={tr("Selected area")}>
        <span className="focusLabel">
          <Crosshair size={15} />
          {focus ? (
            <b>
              <CarrierText>{selectionLabel(focus)}</CarrierText>
            </b>
          ) : (
            <b>{tr("Split a product by source book to study a partner")}</b>
          )}
          {clear && (
            <button type="button" className="link" onClick={clear}>
              {tr("Clear")}
            </button>
          )}
        </span>
        {months.length > 0 && (
          <p className="vizNote">
            {tr(monthLabel(months[0].m))} – {tr(monthLabel(months.at(-1)!.m))}
          </p>
        )}
        {draft && (
          <button
            className="secondary small"
            onClick={() => openPrevention(draft)}
          >
            {tr("Create campaign ·")} {tr(initiative[draft.key].name)}
          </button>
        )}
        {focus && v && (
          <ul className="tests">
            {studyMetrics.map((sm) => {
              const t = test(v, sm.id),
                busyHere = running.find(
                  (x) => x.metric === sm.id && sameFocus(x.focus, focus),
                );
              const fmt = (n: number) =>
                sm.id === "severity"
                  ? money(n)
                  : sm.id === "loss"
                    ? pct(n)
                    : decimal(n, 1) + "%";
              return (
                <li key={sm.id} className={t?.significant ? "hot" : ""}>
                  <span>
                    <b>{tr(sm.label)}</b>
                    {t ? (
                      <em>
                        {fmt(t.value)} {tr("against")} {fmt(t.expected)}{" "}
                        {tr("priced ·")} {decimal(t.ratio, 2)}×
                      </em>
                    ) : (
                      <em>{tr("Too few claims to judge")}</em>
                    )}
                  </span>
                  {busyHere ? (
                    <small className="amber">
                      {tr("Study due")} {date(busyHere.due)}
                    </small>
                  ) : v[M.claims] < 8 ? (
                    <small>{tr("Need 8 claims")}</small>
                  ) : t?.significant ? (
                    <button
                      type="button"
                      className="primary small"
                      disabled={busy || broke}
                      title={tr(
                        busy
                          ? "Analysts have no time for another study"
                          : broke
                            ? "Not enough cash"
                            : undefined,
                      )}
                      onClick={() =>
                        dispatch({
                          kind: "study",
                          focus,
                          metric: sm.id,
                          from: months[0].m,
                          to: months.at(-1)!.m,
                        })
                      }
                    >
                      <FlaskConical size={13} /> {tr(sm.question)}
                    </button>
                  ) : (
                    t && (
                      <small className="good">
                        {tr("Within normal range")}
                      </small>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="vizNote">
          {tr("Study · ~")}
          {days} {tr("days ·")} {money(g.p.studyFee)}{" "}
          {tr("· Requires results well above the pricing basis.")}
        </p>
      </section>

      {alerts.length > 0 && (
        <section aria-label={tr("Alerts")}>
          <h4>{tr("Portfolio alerts · last 6 months")}</h4>
          <ul className="alertList">
            {alerts.slice(0, 4).map((x) => (
              <li key={x.line + x.metric}>
                <button
                  type="button"
                  onClick={() =>
                    open(
                      blank(x.line),
                      "object",
                      x.metric === "loss" ? "loss" : x.metric,
                    )
                  }
                >
                  <span className="signalTitle">
                    <TriangleAlert size={15} className="amber" />
                    <b>{tr(world.lines[x.line])}</b>
                    <em>
                      {tr(studyMetrics.find((m) => m.id === x.metric)!.label)}{" "}
                      {decimal(x.ratio, 2)}×
                    </em>
                  </span>
                </button>
                <button
                  className="secondary small"
                  onClick={() =>
                    openPrevention(suggest(g, blank(x.line), x.metric)!)
                  }
                >
                  {tr("Create campaign")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
