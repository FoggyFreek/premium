import {
  investigationCapacity,
  investigationScore,
  investigationMinimum,
} from "../../engine/claims";
import { CarrierText } from "../../components/Carrier";
import { useState } from "react";
import { InterviewDesk } from "./Interview";
import { ArrowUpRight } from "lucide-react";
import { Screen } from "../../lib/screens";
import { ImpactReview } from "../../components/ImpactReview";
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

export function Claims() {
  const g = useGame(),
    [view, set] = useState<"queue" | "partners" | "history" | "stp">("queue"),
    stp = stpReady(g),
    history = view === "history",
    items = history ? g.recent : view === "partners" ? g.partnerQueue : g.queue;
  const rate = baseDetection(g);
  const paused = operationsPaused(g);
  const overdue = overdueClaims(g);
  const longWaits = overdueClaims(g, longWaitDays);
  return (
    <>
      <InterviewDesk />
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
      <div className="split">
        <Box title={tr("Fraud system")}>
          <p className={fraudDown(g) ? "bad" : ""}>
            {paused
              ? tr(
                  "Cyber incident · In-house payments resume {0}. Partners continue settling their own claims.",
                  date(operationsResume(g) - 1),
                )
              : fraudDown(g)
                ? tr(
                    "The fraud system is down. Claims are paid without a check until it is back.",
                  )
                : tr(
                    "Automatic checks add {0} points to fraud detection.",
                    Math.round(100 * g.p.system * fraudLevel(g)),
                  ) +
                  (performanceOf(g, FRAUD) < 1
                    ? tr(
                        " The system is overloaded and skips part of its checks.",
                      )
                    : "")}
          </p>
          <button className="secondary" onClick={() => go(Screen.Research)}>
            {tr("Upgrade in R&D")} <ArrowUpRight size={14} />
          </button>
        </Box>
        <Box title={tr("Review policy")}>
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
              {!g.teams[2].count
                ? tr("Hire a fraud investigator to start automatic checks.")
                : tr(
                    "Up to {0} checks per day at {1} each for scores of {2}+ and claims of {3} or more. Investigating honest customers hurts reputation.",
                    investigationCapacity(g),
                    money(g.p.audit),
                    investigationScore,
                    money(investigationMinimum),
                  )}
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
      </div>
      <Box
        className="claimsDesk"
        title={tr("Claims desk")}
        help={tr(
          "After {0} days each open claim costs {1}/day. After {2} days it also costs reputation daily.",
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
              onClick={() => set("queue")}
            >
              {tr("Queue (")}
              {g.queue.length})
            </button>
            {(g.partnerQueue.length > 0 || view === "partners") && (
              <button
                aria-pressed={view === "partners"}
                onClick={() => set("partners")}
              >
                {tr("Settled by partners (")}
                {g.partnerQueue.length})
              </button>
            )}
            <button aria-pressed={history} onClick={() => set("history")}>
              {tr("Recent decisions")}
            </button>
            {stp && (
              <button aria-pressed={view === "stp"} onClick={() => set("stp")}>
                {tr("STP limits")}
              </button>
            )}
          </div>
          <button className="secondary" onClick={() => go(Screen.Workforce)}>
            {g.teams[1].count}{" "}
            {tr(g.teams[1].count === 1 ? "handler" : "handlers")}{" "}
            {tr("· Manage")}
          </button>
        </div>
        {stp && view === "stp" ? (
          <>
            <p>
              {tr(
                "New in-house claims with a risk score below 50 settle immediately up to the product limit after cover and excess. Coverage reviews stay manual.",
              )}{" "}
              {tr(
                "Set a limit from {0} (off) to {1}.",
                money(0),
                money(stpCeiling(g)),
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
          >
            {items.slice(0, 100).map((q) => (
              <tr key={q.id}>
                <td>
                  #{q.id}
                  <p>{date(q.day - 1)}</p>
                </td>
                <td>{tr(world.lines[q.line])}</td>
                <td>
                  {q.partner === undefined ? (
                    tr("Own")
                  ) : (
                    <CarrierText>{world.partners[q.partner].name}</CarrierText>
                  )}
                </td>
                <td>{city(q.area)}</td>
                <td>
                  {money(q.amount)}
                  {q.filed !== undefined && (
                    <p>
                      {tr("Filed")} {money(q.filed)} ·{" "}
                      {tr(q.coverageReason ?? "Reviewed")}
                    </p>
                  )}
                </td>
                {history && (
                  <td>{q.paid == null ? "—" : scoreMoney(q.paid)}</td>
                )}
                <td>{q.score}/100</td>
                <td>
                  {tr(q.status)}
                  {q.instant && (
                    <p className="good">{tr("Instant decision")}</p>
                  )}
                </td>
                <td>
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
                  ) : view === "partners" ? (
                    tr("Partner settles {0}", date((q.due ?? g.day) - 1))
                  ) : (
                    <div className="actions">
                      {["Pay", "Investigate"].map((choice) => (
                        <button
                          key={choice}
                          disabled={paused}
                          className="secondary"
                          onClick={() =>
                            dispatch({ kind: "claim", id: q.id, choice })
                          }
                        >
                          {tr(choice)}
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
          <p>
            {tr(
              history
                ? "No decisions yet."
                : "Queue empty · Automatic review active.",
            )}
          </p>
        )}
      </Box>
      {view === "stp" && <StpReview />}
      <ImpactReview />
    </>
  );
}
