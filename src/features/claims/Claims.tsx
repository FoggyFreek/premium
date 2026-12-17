import { useState } from "react";
import { InterviewDesk } from "./Interview";
import { ArrowUpRight } from "lucide-react";
import { Screen } from "../../lib/screens";
import { ImpactReview } from "../../components/ImpactReview";
import {
  fraudDown,
  operationsPaused,
  operationsResume,
  fraudLevel,
  performanceOf,
  FRAUD,
} from "../../engine/systems";
import { useGame, dispatch, go, rule, reviewInterview } from "../../stores/game";
import { city, money, date, pct } from "../../lib/format";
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

export function Claims() {
  const g = useGame(),
    [view, set] = useState<"queue" | "partners" | "history">("queue"),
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
          ...(!paused && g.active.some((e) => e.reinforced) && {
            "Extra cases per day": g.active.filter((e) => e.reinforced).length * g.p.capacity,
          }),
          "With partners": g.partnerQueue.length,
          "Claims paid YTD": money(g.y.claims),
          "Base detection": pct(rate * 100),
          "Fraud reputation":
            g.easy >= g.p.easyMonths ? "Easy target" : "Standard",
        }}
      />
      <div className="split">
        <Box title="Fraud system">
          <p className={fraudDown(g) ? "bad" : ""}>
            {paused
              ? "Cyber incident · In-house payments resume " + date(operationsResume(g) - 1) + ". Partners continue settling their own claims."
              : fraudDown(g)
              ? "The fraud system is down. Claims are paid without a check until it is back."
              : "Automatic checks add " +
                Math.round(100 * g.p.system * fraudLevel(g)) +
                " points to fraud detection." +
                (performanceOf(g, FRAUD) < 1
                  ? " The system is overloaded and skips part of its checks."
                  : "")}
          </p>
          <button className="secondary" onClick={() => go(Screen.Research)}>
            Upgrade in R&amp;D <ArrowUpRight size={14} />
          </button>
        </Box>
        <Box title="Review policy">
          <Slider
            title="Strictness"
            info="Stricter screening catches more fraud and flags more honest customers."
            min={0}
            max={100}
            value={g.rules.strict}
            set={(n) => rule("strict", n)}
          />
        </Box>
      </div>
      <Box title="Claims desk" help={<>After {g.p.late} days each open claim costs {money(g.p.lateCaseCost)}/day. After {longWaitDays} days it also costs reputation daily.</>}>
        {view === "queue" && (
          <>
            {overdue > 0 && <p className="amber">{overdue} overdue · {money(overdue * g.p.lateCaseCost)}/day</p>}
            {longWaits > 0 && <p className="bad">{longWaits} waiting over {longWaitDays} days · −{dailyReputationLoss(longWaits).toFixed(3)} reputation/day</p>}
          </>
        )}
        <div className="actions">
          <div className="viewSwitch" role="group" aria-label="Claims view">
            <button
              aria-pressed={view === "queue"}
              onClick={() => set("queue")}
            >
              Queue ({g.queue.length})
            </button>
            {(g.partnerQueue.length > 0 || view === "partners") && (
              <button
                aria-pressed={view === "partners"}
                onClick={() => set("partners")}
              >
                Settled by partners ({g.partnerQueue.length})
              </button>
            )}
            <button
              aria-pressed={history}
              onClick={() => set("history")}
            >
              Recent decisions
            </button>
          </div>
          <button className="secondary" onClick={() => go(Screen.Workforce)}>
            {g.teams[1].count} {g.teams[1].count === 1 ? "handler" : "handlers"}{" "}
            · Manage
          </button>
        </div>
        {items.length ? (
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
                <td>{world.lines[q.line]}</td>
                <td>
                  {q.partner === undefined ? "Own" : world.partners[q.partner].name}
                </td>
                <td>{city(q.area)}</td>
                <td>{money(q.amount)}</td>
                {history && (
                  <td>
                    {q.paid == null
                      ? "—"
                      : q.paid.toLocaleString("en-IE", {
                          style: "currency",
                          currency: "EUR",
                        })}
                  </td>
                )}
                <td>{q.score}/100</td>
                <td>{q.status}</td>
                <td>
                  {history ? (
                    g.interviews?.some(c=>c.claim.id===q.id) ?
                      <button className="secondary" onClick={()=>reviewInterview(q.id)}>Open file</button>
                      : q.fraud || "Honest"
                  ) : view === "partners" ? (
                    "Partner settles " + date((q.due ?? g.day) - 1)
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
                          {choice}
                          {choice === "Investigate"
                            ? " " + money(g.p.audit)
                            : ""}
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
            {history
              ? "No decisions yet."
              : "Queue empty · Automatic review active."}
          </p>
        )}
      </Box>
      <ImpactReview />
    </>
  );
}
