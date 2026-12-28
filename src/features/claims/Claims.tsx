import { Pagination } from "../../components/Pagination";
import { Help } from "../../components/Help";
import { Metrics } from "../../components/Metrics";
import {
  investigationCapacity,
  investigationScore,
  investigationMinimum,
} from "../../engine/claims";
import { CarrierText } from "../../components/Carrier";
import { useState } from "react";
import { InterviewDesk } from "./Interview";
import { ArrowUpRight, Pause } from "lucide-react";
import { Screen } from "../../lib/screens";
import { DisasterCards, ImpactReview } from "../../components/ImpactReview";
import { StpReview } from "../../components/StpReview";
import {
  fraudDown,
  operationsPaused,
  operationsResume,
  fraudLevel,
  performanceOf,
  stpCeiling,
  stpKeys,
  stpLimit,
  stpReady,
  FRAUD,
} from "../../engine/systems";
import {
  useGame,
  clockPaused,
  dispatch,
  go,
  rule,
  reviewInterview,
} from "../../stores/game";
import { city, money, date, pct, decimal, scoreMoney } from "../../lib/format";
import {
  world,
  openInterview,
  overdueClaims,
  dailyReputationLoss,
  longWaitDays,
  baseDetection,
} from "../../engine/model";
import { Summary } from "../../components/Summary";
import { Box } from "../../components/Box";
import { Slider } from "../../components/Slider";
import { Table } from "../../components/Table";
import { translator } from "../../lib/i18n";

const tr = translator("claims");
const pageSize = 5;

export function Claims() {
  const g = useGame(),
    [view, setView] = useState<"queue" | "partners" | "history" | "stp">(
      "queue",
    ),
    stp = stpReady(g),
    history = view === "history",
    items = history ? g.recent : view === "partners" ? g.partnerQueue : g.queue;
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  if (page > pages) setPage(pages);
  function switchView(next: typeof view) {
    setView(next);
    setPage(1);
  }
  const rate = baseDetection(g);
  const paused = operationsPaused(g);
  const timePaused = view === "queue" && clockPaused();
  const overdue = overdueClaims(g);
  const longWaits = overdueClaims(g, longWaitDays);
  return (
    <>
      <Summary
        items={{
          "Pending claims": g.queue.length + Number(!!openInterview(g)),
          "Overdue claims": overdue,
          ...(!paused &&
            g.active.some((e) => e.reinforced) && {
              "Extra cases per day":
                g.active.filter((e) => e.reinforced).length * g.p.capacity,
            }),
          "With partners": g.partnerQueue.length,
          "Claims paid YTD": money(g.y.claims),
          "Base detection": pct(rate * 100),
          "Fraud reputation":
            g.easy >= g.p.easyMonths ? "Easy target" : "Standard",
        }}
      />
      <DisasterCards />
      <div className="split claimsControls">
        <Box title={tr("Fraud system")}>
          {paused || fraudDown(g) ? (
            <p className="bad">
              {paused
                ? tr(
                    "Cyber incident · In-house payments resume {0}. Partners continue settling their own claims.",
                    date(operationsResume(g) - 1),
                  )
                : tr(
                    "The fraud system is down. Claims are paid without a check until it is back.",
                  )}
            </p>
          ) : (
            <>
              <Metrics
                items={[
                  [
                    tr("Detection bonus"),
                    tr("+{0} pp", Math.round(100 * g.p.system * fraudLevel(g))),
                  ],
                  [
                    tr("System performance"),
                    pct(100 * performanceOf(g, FRAUD)),
                    performanceOf(g, FRAUD),
                  ],
                ]}
              />
              {performanceOf(g, FRAUD) < 1 && (
                <p className="amber">
                  {tr("Overloaded · Some checks skipped")}
                </p>
              )}
            </>
          )}
          <button className="secondary" onClick={() => go(Screen.Research)}>
            {tr("Upgrade in ICT & projects")} <ArrowUpRight size={14} />
          </button>
        </Box>
        <Box title={tr("Review policy")}>
          {!g.rules.skipInvestigations && g.teams[2].count > 0 && (
            <Metrics
              items={[
                [tr("Max checks / day"), investigationCapacity(g)],
                [tr("Cost / check"), money(g.p.audit)],
                [tr("Risk score"), investigationScore + "+"],
                [tr("Minimum claim"), money(investigationMinimum)],
              ]}
            />
          )}
          <label className="option">
            <span>{tr("Let Fraud investigate suspicious claims")}</span>
            <input
              type="checkbox"
              checked={!g.rules.skipInvestigations}
              onChange={(e) => rule("skipInvestigations", +!e.target.checked)}
            />
          </label>
          {!g.rules.skipInvestigations && (
            <p>
              {g.teams[2].count
                ? tr("Investigating honest customers hurts reputation.")
                : tr("Hire a fraud investigator to start automatic checks.")}
            </p>
          )}
          <Slider
            title={tr("Strictness")}
            info={tr(
              "Stricter screening catches more fraud and flags more honest customers.",
            )}
            min={0}
            max={100}
            value={g.rules.strict}
            set={(n) => rule("strict", n)}
          />
        </Box>
        <InterviewDesk />
      </div>
      <Box
        className="claimsDesk"
        title={tr("Claims desk")}
        help={tr(
          "After {0} days each open claim costs {1}/day. The longer customers wait, the more likely they are to complain. Customer service can halve this risk. After {2} days you also lose reputation daily.",
          g.p.late,
          money(g.p.lateCaseCost),
          longWaitDays,
        )}
      >
        {view === "queue" && (
          <>
            {overdue > 0 && (
              <p className="amber">
                {overdue} {tr("overdue ·")} {money(overdue * g.p.lateCaseCost)}
                {tr("/day")}
              </p>
            )}
            {longWaits > 0 && (
              <p className="bad">
                {longWaits} {tr("waiting over")} {longWaitDays} {tr("days · −")}
                {decimal(dailyReputationLoss(longWaits), 3)}{" "}
                {tr("reputation/day")}
              </p>
            )}
          </>
        )}
        <div className="actions">
          <div
            className="viewSwitch"
            role="group"
            data-guide="claims"
            aria-label={tr("Claims view")}
          >
            <button
              aria-pressed={view === "queue"}
              onClick={() => switchView("queue")}
            >
              {tr("Queue (")}
              {g.queue.length})
            </button>
            {(g.partnerQueue.length > 0 || view === "partners") && (
              <button
                aria-pressed={view === "partners"}
                onClick={() => switchView("partners")}
              >
                {tr("Settled by partners (")}
                {g.partnerQueue.length})
              </button>
            )}
            <button
              aria-pressed={history}
              onClick={() => switchView("history")}
            >
              {tr("Recent decisions")}
            </button>
            {stp && (
              <button
                aria-pressed={view === "stp"}
                onClick={() => switchView("stp")}
              >
                {tr("STP limits")}
              </button>
            )}
          </div>
          <button className="secondary" onClick={() => go(Screen.Workforce)}>
            {g.teams[1].count}{" "}
            {tr(g.teams[1].count === 1 ? "handler" : "handlers")}{" "}
            {tr("· Manage")}
          </button>
          {view !== "stp" && (
            <Pagination page={page} pages={pages} setPage={setPage} />
          )}
        </div>
        {stp && view === "stp" ? (
          <>
            <Metrics
              items={[
                [tr("Risk score"), "< 50"],
                [tr("Off"), money(0)],
                [tr("Maximum limit"), money(stpCeiling(g))],
              ]}
            />
            <p>
              {tr(
                "New in-house claims settle up to the limit after cover and excess. Coverage and liability reviews stay manual.",
              )}
            </p>
            {fraudDown(g) && (
              <p className="amber">
                {tr("STP is paused until fraud checks resume.")}
              </p>
            )}
            <div className="split">
              {world.lines.map((name, line) => (
                <Slider
                  key={name}
                  title={tr(name)}
                  min={0}
                  max={stpCeiling(g)}
                  resetValue={g.p.instant}
                  unit="€"
                  value={stpLimit(g, line)}
                  set={(value) => rule(stpKeys[line], value)}
                />
              ))}
            </div>
          </>
        ) : items.length ? (
          <Table
            head={[
              "Claim",
              "Line",
              "Book",
              "Area",
              "Claim amount",
              ...(history ? ["Paid"] : []),
              "Risk",
              "Status",
              history ? "Finding" : "Action",
            ]}
            headerActions={{
              Action: timePaused && (
                <Help label={tr("Time paused")} icon={Pause}>
                  {tr("Resume time to handle claims.")}
                </Help>
              ),
            }}
          >
            {items.slice((page - 1) * pageSize, page * pageSize).map((q) => (
              <tr key={q.id}>
                <td>
                  #{q.id}
                  <p>{date(q.day - 1)}</p>
                </td>
                <td data-label={tr("Line")}>{tr(world.lines[q.line])}</td>
                <td data-label={tr("Book")}>
                  {q.partner === undefined ? (
                    tr("Own")
                  ) : (
                    <CarrierText>{world.partners[q.partner].name}</CarrierText>
                  )}
                </td>
                <td data-label={tr("Area")}>{city(q.area)}</td>
                <td data-label={tr("Claim amount")}>
                  {money(q.amount)}
                  {q.filed !== undefined && (
                    <p>
                      {tr("Filed")} {money(q.filed)} ·{" "}
                      {tr(q.coverageReason ?? "Reviewed")}
                    </p>
                  )}
                </td>
                {history && (
                  <td data-label={tr("Paid")}>
                    {q.paid == null ? "—" : scoreMoney(q.paid)}
                  </td>
                )}
                <td data-label={tr("Risk")}>{q.score}/100</td>
                <td data-label={tr("Status")}>
                  {tr(q.status)}
                  {q.legal?.route && <p>{tr(q.legal.route)}</p>}
                  {q.instant && (
                    <p className="good">
                      {tr(q.legal ? "Automated intake" : "Instant decision")}
                    </p>
                  )}
                </td>
                <td data-label={history ? tr("Finding") : undefined}>
                  {history ? (
                    g.interviews?.some((c) => c.claim.id === q.id) ? (
                      <button
                        className="secondary"
                        onClick={() => reviewInterview(q.id)}
                      >
                        {tr("Open file")}
                      </button>
                    ) : (
                      <>
                        {tr(q.fraud || "Honest")}
                        {q.investigated && (
                          <small> · {tr("Investigated by Fraud")}</small>
                        )}
                      </>
                    )
                  ) : q.legal ? (
                    <button
                      className="secondary"
                      onClick={() => go(Screen.Workforce)}
                    >
                      {tr("Manage jurists")}
                    </button>
                  ) : view === "partners" ? (
                    tr("Partner settles {0}", date((q.due ?? g.day) - 1))
                  ) : (
                    <div className="actions">
                      {["Pay", "Investigate"].map((choice) => (
                        <button
                          key={choice}
                          data-choice={choice}
                          data-risk={q.score}
                          disabled={paused || timePaused}
                          className="secondary"
                          onClick={() =>
                            dispatch({ kind: "claim", id: q.id, choice })
                          }
                        >
                          {tr(
                            q.line === 7 && choice === "Pay"
                              ? "Approve intake"
                              : choice,
                          )}
                          {choice === "Investigate" && " " + money(g.p.audit)}
                        </button>
                      ))}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <p>{tr(history ? "No decisions yet." : "Queue empty")}</p>
        )}
      </Box>
      {view === "stp" && <StpReview />}
      <ImpactReview />
    </>
  );
}
