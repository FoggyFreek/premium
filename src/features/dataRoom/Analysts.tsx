import {
  ChevronRight,
  Crosshair,
  FlaskConical,
  LockKeyhole,
  Search,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { Screen } from "../../lib/screens";
import { initiative } from "../../engine/initiatives";
import { suggest } from "../../engine/recommendations";
import { openPrevention, dispatch, go } from "../../stores/game";
import { introLine } from "../../engine/growth";
import { money, pct, date } from "../../lib/format";
import { world, type Game } from "../../engine/model";
import {
  M,
  monthLabel,
  monthOf,
  period,
  blank,
  focusLabel,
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
import {
  featureProject,
  focusReady,
  studyDays,
  studySlots,
  partnerWork,
} from "../../engine/systems";
import { measureById } from "../../engine/risk";
import { Box } from "./Box";

const kindText: Record<string, string> = {
  intro: "First review complete",
  cause: "Root cause found",
  deeper: "Dig deeper",
  event: "Passing event",
  noise: "Normal variation",
  spread: "Spread across products",
  partner: "Partner book",
  selection: "Selection reviewed",
};

export function Analysts({
  g,
  months,
  focus,
  clear,
  open,
}: {
  g: Game;
  months: Month[];
  focus: Focus | null;
  clear?: () => void;
  open: (f: Focus, dim: Dim | undefined, metric: StudyMetric) => void;
}) {
  const analysts = g.teams[3].count,
    running = runningStudies(g),
    slots = studySlots(g),
    days = studyDays(g);
  if (!analysts)
    return (
      <Box title="Analyst desk" className="signals analysts">
        <div className="locked">
          <LockKeyhole size={18} />
          <p>
            Hire an actuarial / data analyst. Analysts compare claims with your pricing basis, study the areas you point out and find the risk measures that fix them.
          </p>
          <button type="button" className="secondary small" onClick={() => go(Screen.Workforce)}>
            Open workforce
          </button>
        </div>
      </Box>
    );
  const v = focus && months.length ? period(months, (m) => focusVec(m, focus)) : null;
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
  const reports = g.studies.filter((x) => x.done).slice(-5).reverse();
  const starter = introLine(g);
  const busy = running.length >= slots,
    broke = g.cash < g.p.studyFee;
  return (
    <Box title="Analyst desk" className="signals analysts" aside={<small>{Math.min(running.length, slots)}/{slots} studies running{running.length > slots && ` · ${running.length - slots} paused until staffed`}</small>}>
      {partnerWork(g)>0 && <p className="muted">Study slots reserved for partner analysis · {partnerWork(g)}</p>}
      {starter >= 0 && (
        <section className="decisionPreview">
          <strong>First review · {world.lines[starter]}</strong>
          <p>Review your largest active product and unlock proof of purchase. You can apply it in Risk measures when the report arrives.</p>
          <button type="button" className="primary small" disabled={busy || broke}
            onClick={() => dispatch({kind:"study", intro:true, focus:blank(starter), metric:"frequency", from:0, to:monthOf(g.day)})}>
            {busy ? "Analysts busy" : broke ? "Insufficient cash" : "Start review"} · {days} days · {money(g.p.studyFee)}
          </button>
        </section>
      )}
      <section className="studyFocus" aria-label="Selected area">
        <span className="focusLabel">
          <Crosshair size={15} />
          {focus ? <b>{focusLabel(focus)}</b> : <b>Split a product by source book to study a partner</b>}
          {clear && (
            <button type="button" className="link" onClick={clear}>
              Clear
            </button>
          )}
        </span>
        <p className="vizNote">
          {months.length ? monthLabel(months[0].m) + " – " + monthLabel(months.at(-1)!.m) : ""} · Select a bar, a line or a matrix cell to point the analysts at it.
          {" "}Expected claims account for regular seasonal changes. Catastrophes and emerging risks can still push losses above expectations.
        </p>
        {draft && (
          <button className="secondary small" onClick={() => openPrevention(draft)}>
            Create campaign · {initiative[draft.key].name}
          </button>
        )}
        {focus && v && (
          <ul className="tests">
            {studyMetrics.map((sm) => {
              const t = test(v, sm.id),
                busyHere = running.find((x) => x.metric === sm.id && sameFocus(x.focus, focus));
              const fmt = (n: number) => (sm.id === "severity" ? money(n) : sm.id === "loss" ? pct(n) : n.toFixed(1) + "%");
              return (
                <li key={sm.id} className={t?.significant ? "hot" : ""}>
                  <span>
                    <b>{sm.label}</b>
                    {t ? (
                      <em>
                        {fmt(t.value)} against {fmt(t.expected)} priced · {t.ratio.toFixed(2)}×
                      </em>
                    ) : (
                      <em>Too few claims to judge</em>
                    )}
                  </span>
                  {busyHere ? (
                    <small className="amber">Study due {date(busyHere.due)}</small>
                  ) : v[M.claims] < 8 ? (
                    <small>Need 8 claims</small>
                  ) : t?.significant ? (
                    <button
                      type="button"
                      className="primary small"
                      disabled={busy || broke}
                      title={busy ? "Analysts have no time for another study" : broke ? "Not enough cash" : undefined}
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
                      <FlaskConical size={13} /> {sm.question}
                    </button>
                  ) : (
                    t && <small className="good">Within normal range</small>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="vizNote">
          Study · ~{days} days · {money(g.p.studyFee)} · Requires results well above the pricing basis.
        </p>
      </section>

      {alerts.length > 0 && (
        <section aria-label="Alerts">
          <h4>Portfolio alerts · last 6 months</h4>
          <ul className="alertList">
            {alerts.slice(0, 4).map((x) => (
              <li key={x.line + x.metric}>
                <button type="button" onClick={() => open(blank(x.line), "object", x.metric === "loss" ? "loss" : x.metric)}>
                  <span className="signalTitle">
                    <TriangleAlert size={15} className="amber" />
                    <b>{world.lines[x.line]}</b>
                    <em>{studyMetrics.find((m) => m.id === x.metric)!.label} {x.ratio.toFixed(2)}×</em>
                  </span>
                </button>
                <button className="secondary small" onClick={() => openPrevention(suggest(g, blank(x.line), x.metric)!)}>
                  Create campaign
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(running.length > 0 || reports.length > 0) && (
        <section aria-label="Reports">
          <h4>Reports</h4>
          <ul className="reports">
            {running.map((x) => (
              <li key={x.id}>
                <span className="signalTitle">
                  <FlaskConical size={15} className="amber" />
                  <b>{focusLabel(x.focus)}</b>
                </span>
                <span>
                  {x.intro ? "First review" : studyMetrics.find((m) => m.id === x.metric)!.question} · due {date(x.due)}
                </span>
                <progress max={x.due - x.day} value={g.day - x.day} />
              </li>
            ))}
            {reports.map((x) => (
              <Report key={x.id} x={x} open={open} ready={!x.result?.next || focusReady(g, x.result.next)} />
            ))}
          </ul>
        </section>
      )}
    </Box>
  );
}

function Report({ x, open, ready }: { x: Study; ready: boolean; open: (f: Focus, dim: Dim | undefined, metric: StudyMetric) => void }) {
  const r = x.result!;
  return (
    <li className={"report " + r.kind}>
      <span className="signalTitle">
        {r.kind === "cause" ? <ShieldCheck size={15} className="good" /> : r.kind === "deeper" ? <Search size={15} className="amber" /> : <ChevronRight size={15} />}
        <b>{r.kind === "cause" && !r.measures.length ? "Cause found · reprice" : kindText[r.kind]}</b>
        <em>{focusLabel(x.focus)}</em>
      </span>
      <span>{r.text}</span>
      {r.measures.length > 0 && (
        <span className="chips">
          {r.measures.map((id) => (
            <span key={id}>{measureById.get(id)?.name}</span>
          ))}
        </span>
      )}
      {r.kind === "deeper" && r.next && (
        <button type="button" className="secondary small" disabled={!ready} onClick={() => open(r.next!, r.dim, x.metric)}>
          {ready ? "Follow the lead" : "Needs the " + featureProject("mart").name.toLowerCase()}{" "}
          {ready ? <ChevronRight size={13} /> : <LockKeyhole size={13} />}
        </button>
      )}
      {r.measures.length > 0 && (
        <button type="button" className="secondary small" onClick={() => open(blank(x.focus.line), undefined, x.metric)}>
          Review measures <ChevronRight size={13} />
        </button>
      )}
    </li>
  );
}
