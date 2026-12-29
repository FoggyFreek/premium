import { useState } from "react";
import { Metrics, ShareBar } from "../../components/Metrics";
import { Bell, BellOff, CircleAlert, Plus, Minus } from "lucide-react";
import {
  annualSkillChange,
  annualSkillLoss,
  hrSupport,
  maintenanceSetting,
  maxTraining,
  trainingStep,
  onboardingDays,
  trainingRate,
} from "../../engine/hr";
import {
  adviceUnits,
  adviceWork,
  legalModes,
  legalCapacity,
  legalDemand,
  legalFee,
  legalReach,
} from "../../engine/legal";
import { juristTeam } from "../../engine/systems";
import { Help } from "../../components/Help";
import { DepartmentEffects } from "./DepartmentEffects";
import { officeBenefits } from "../../engine/growth";
import {
  baseEfficiency,
  employeeCapacity,
  ictTeam,
  onMaintenance,
  satisfaction,
} from "../../engine/systems";
import {
  consultantTeam,
  consultantTrainingDays,
  annualSalary,
} from "../../engine/markets";
import {
  useGame,
  plannedWorkforce,
  dispatch,
  reviewProject,
  rule,
  sickLeaveAlerts,
  toggleSickLeaveAlerts,
  workloadAlerts,
  toggleWorkloadAlerts,
} from "../../stores/game";
import { money, pct, decimal, grouped } from "../../lib/format";
import { world } from "../../engine/model";
import { Summary } from "../../components/Summary";
import { Box } from "../../components/Box";
import { Table } from "../../components/Table";
import { Slider } from "../../components/Slider";
import { translator } from "../../lib/i18n";

const tr = translator("workforce");

function alertBell(label: string, enabled: boolean, toggle: () => void) {
  return (
    <button
      className="workforceBell"
      title={label}
      aria-label={label}
      aria-pressed={enabled}
      onClick={toggle}
    >
      {enabled ? <Bell size={15} /> : <BellOff size={15} />}
    </button>
  );
}

export function Workforce() {
  const [view, setView] = useState("Departments");
  const current = useGame(),
    g = plannedWorkforce(current),
    support = hrSupport(g),
    t = g.teams;
  const pay = (i: number) => annualSalary(g, i);
  const output = t.map((team, i) =>
    team.count ? employeeCapacity(g, i) / baseEfficiency(i) : null,
  );
  const trainees = t.reduce(
    (sum, x, i) => sum + (trainingRate(g, i) ? x.count : 0),
    0,
  );
  const training = trainees * g.rules.training;
  const net = annualSkillChange(g, support);
  const maintain = maintenanceSetting(g);
  const maintaining = onMaintenance(g);
  const department = (i: number) =>
    i === consultantTeam ? tr("Investment team") : tr(world.teams[i]);
  return (
    <>
      <Summary
        help={{ "Base hiring skill": tr(officeBenefits[g.office]) }}
        items={{
          Employees: t.reduce((s, x) => s + x.count, 0),
          "Annual payroll": money(
            t.reduce((s, x, i) => s + x.count * pay(i), training),
          ),
          "Base hiring skill": grouped(world.cities[g.office].talent) + " / 5",
          "Staff satisfaction": Math.round(satisfaction(g)) + " / 100",
        }}
      />
      <div
        className="viewSwitch workforceViews"
        role="group"
        aria-label={tr("Workforce view")}
      >
        {["Departments", "Legal handling", "Professional development"].map(
          (label) => (
            <button
              key={label}
              data-guide={label === "Legal handling" ? "legal" : undefined}
              aria-pressed={view === label}
              onClick={() => setView(label)}
            >
              {tr(label)}
            </button>
          ),
        )}
      </div>
      {view === "Departments" && (
        <Box title={tr("Departments")}>
          <div className="actions">
            <span>{tr("Hire 7 days’ pay")}</span>
            <span>{tr("Dismiss 30 days’ pay")}</span>
            <Help label={tr("recruitment and dismissal costs")}>
              {tr(
                "Hiring costs 7 days’ pay and dismissal costs 30 days’ pay. These one-time fees are separate from payroll. While paused, you can revise each team freely. You pay only for the net change per team when you resume. During play, you pay immediately.",
              )}
            </Help>
            {g !== current && (
              <strong className="amber" role="status">
                {tr("Due on resume {0}", money(current.cash - g.cash))}
              </strong>
            )}
          </div>
          <Table
            head={[
              "Department",
              "Staff",
              "Effects",
              "Skill",
              "Workload",
              "Output",
              "Sick leave",
              "Salary / yr",
            ]}
            headerActions={{
              Output: (
                <Help label={tr("Output")}>
                  {tr(
                    "100% is standard output per employee at skill 3/5. Skill, sick leave, onboarding, staff satisfaction and systems affect output.",
                  )}
                </Help>
              ),
              Workload: alertBell(
                tr("Alert on high workload for 2 consecutive weeks"),
                workloadAlerts,
                toggleWorkloadAlerts,
              ),
              "Sick leave": alertBell(
                tr("Alert on high sick leave (>10%)"),
                sickLeaveAlerts,
                toggleSickLeaveAlerts,
              ),
            }}
          >
            {t.map((x, i) => (
              <tr key={i} className="teamRow" data-team={i}>
                <td>
                  {department(i)}
                  <Help label={department(i)}>
                    {tr(
                      [
                        "Underwriters verify precautions on flagged policies, reducing claim frequency by 10%. Underwriters check the oldest applications that fit their remaining capacity first.",
                        "Settlement speed",
                        "Detects fraud and can investigate high-risk claims automatically.",
                        "Case hints, offers and maps",
                        "Without customer service, complaints can build up every month, even when claims are paid on time. An effective team can halve the risk of complaints about overdue claims. Staff also build reputation, lower broker fees and help direct customers renew.",
                        "Compliance checks partner invoices and sales. It reduces partner commissions, complaints about delegated sales and the risk of regulatory action.",
                        "Each HR employee supports up to 10 people. Skill and sick leave affect recruitment, retention, development and onboarding.",
                        "After {0} days on staff, each investment team member starts giving advice and helps make market forecasts more accurate.",
                        "Adjust sprint capacity in ICT & projects to change development speed and workload. Click Safe there to give the team time to recover.",
                        "Jurists assess liability after coverage checks. Skill improves capacity and settlement accuracy.",
                      ][i],
                      consultantTrainingDays,
                    )}
                  </Help>
                </td>
                <td>
                  <div className="count">
                    <button
                      title={tr("Dismiss an employee from {0}", department(i))}
                      disabled={!x.count}
                      onClick={() =>
                        dispatch({ kind: "staff", team: i, delta: -1 })
                      }
                    >
                      <Minus size={14} />
                    </button>
                    <span
                      className={
                        x.count !== current.teams[i].count ? "amber" : undefined
                      }
                    >
                      {x.count}
                    </span>
                    <button
                      title={tr("Hire for {0}", department(i))}
                      onClick={() =>
                        dispatch({ kind: "staff", team: i, delta: 1 })
                      }
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </td>
                <td>
                  <DepartmentEffects game={g} team={i} />
                </td>
                <td data-label={tr("Skill")}>
                  {x.skill < 5 && x.skill >= 4.95
                    ? tr("4.9+")
                    : decimal(x.skill, 1)}{" "}
                  / 5{x.count > 0 && <ShareBar share={x.skill / 5} />}
                </td>
                <td
                  data-label={tr("Workload")}
                  className={x.load > g.p.load ? "bad" : ""}
                  title={
                    i === ictTeam && maintaining
                      ? tr(
                          "Routine maintenance on IT systems. It adds no overtime.",
                        )
                      : undefined
                  }
                >
                  {tr(
                    !x.count
                      ? "Unstaffed"
                      : i === ictTeam && maintaining
                        ? "Maintenance"
                        : pct(100 * x.load) +
                          (x.load > g.p.load ? tr(" High") : ""),
                  )}
                  {x.count > 0 && !(i === ictTeam && maintaining) && (
                    <ShareBar share={x.load} />
                  )}
                </td>
                <td
                  data-label={tr("Output")}
                  className={(output[i] ?? 1) < 0.9 ? "bad" : ""}
                >
                  {output[i] === null ? "—" : decimal(100 * output[i], 0) + "%"}
                </td>
                <td
                  data-label={tr("Sick leave")}
                  className={x.count && x.sick > 0.1 ? "bad" : ""}
                >
                  {pct(100 * x.sick)}
                </td>
                <td data-label={tr("Salary / yr")}>{money(pay(i))}</td>
              </tr>
            ))}
          </Table>
        </Box>
      )}
      {view === "Legal handling" && (
        <Box
          title={tr("Legal handling")}
          help={
            <>
              <p>
                {tr(
                  "Claims checks coverage before a jurist assesses liability. Partners handle delegated files. Larger and more complex cases take more work.",
                )}
              </p>
              <p>
                <strong>{tr("Outsourced")}</strong> ·{" "}
                {tr(
                  "External jurists handle all referrals for a fee based on the work involved.",
                )}
              </p>
              <p>
                <strong>{tr("Hybrid")}</strong> ·{" "}
                {tr(
                  "Your jurists handle referrals first. External jurists take any overflow.",
                )}
              </p>
              <p>
                <strong>{tr("In-house")}</strong> ·{" "}
                {tr("Files wait for your jurists. Delays affect reputation.")}
              </p>
            </>
          }
        >
          <div className="actions">
            <div
              className="viewSwitch"
              role="group"
              aria-label={tr("Legal handling")}
            >
              {legalModes.map((mode, i) => (
                <button
                  key={mode}
                  aria-pressed={(g.rules.legal ?? 0) === i}
                  onClick={() => rule("legal", i)}
                >
                  {tr(mode)}
                </button>
              ))}
            </div>
          </div>
          {g.rules.legal === 2 && !t[juristTeam].count && (
            <p className="bad">
              {tr("Hire a jurist or switch modes to prevent a backlog.")}
            </p>
          )}
          <Summary
            items={{
              "Estimated demand / year": decimal(legalDemand(g), 1),
              "Internal capacity / year": decimal(legalCapacity(g), 1),
              "Waiting for legal review": g.queue.filter((q) => q.legal).length,
              "External fees this year": money(g.y.items.legal ?? 0),
            }}
          />
          <Metrics
            items={[
              [tr("External fee / unit"), money(legalFee)],
              [tr("Est. outsourcing / year"), money(legalDemand(g) * legalFee)],
              [tr("Jurist salary / year"), money(pay(juristTeam))],
            ]}
          />
          {g.rd.done.legalDesk === undefined ? (
            <div className="actions">
              <button
                className="secondary"
                onClick={() => reviewProject("legalDesk")}
              >
                {tr("Explore the Legal advice desk")}
              </button>
            </div>
          ) : (
            <p>
              <strong>{tr("Legal advice desk")}</strong>{" "}
              {!g.rules.legal || !t[juristTeam].count || !g.products[7]
                ? tr(
                    "Sell liability directly and staff Hybrid or In-house handling to offer advice.",
                  )
                : tr(
                    "Advice uses {0} of {1} units a year and attracts {2} more new direct liability policies. Pending cases take priority.",
                    decimal(adviceWork(g), 1),
                    decimal(adviceUnits, 0),
                    pct(legalReach(g) * 100),
                  )}
            </p>
          )}
        </Box>
      )}
      {view === "Professional development" && (
        <Box
          title={tr("Professional development")}
          helpIcon={CircleAlert}
          help={
            <>
              <strong>{tr("Training")}</strong>
              <br />
              {tr("Skill declines by")} {annualSkillLoss}{" "}
              {tr(
                "point per year. HR coaching lowers the training budget needed to offset that loss. Paid training pauses at skill 5 and resumes when skill drops below 5.",
              )}
              <br />
              <br />
              <strong>{tr("HR support")}</strong>
              <br />
              {tr(
                "New hires start at 75% output and reach full output in",
              )}{" "}
              {Math.ceil(onboardingDays(support))} {tr("days.")}{" "}
              {tr(
                support > 0
                  ? `Current HR support adds up to ${decimal(support, 2)} skill for non-HR hires, slows sick leave growth by ${pct(50 * support)} and speeds recovery.`
                  : "HR staff improve starting skill for non-HR hires, shorten onboarding, reduce sick leave and speed recovery.",
              )}
            </>
          }
        >
          <Slider
            title={tr("Annual training per employee")}
            min={0}
            max={maxTraining}
            step={trainingStep}
            value={g.rules.training}
            unit="€"
            set={(n) => rule("training", n)}
          />
          <button
            className="secondary small"
            disabled={g.rules.training === maintain}
            onClick={() => rule("training", maintain)}
            title={tr(
              "Set the annual budget using current HR support. Recheck it when staffing changes.",
            )}
          >
            {tr("Maintain skill ·")} {money(maintain)} {tr("/ year")}
          </button>
          <Metrics
            items={[
              [tr("HR support"), pct(100 * support), support],
              [
                tr("Net skill below 5"),
                (net > 0 ? "+" : "") + decimal(net, 2) + " " + tr("/ year"),
              ],
              [tr("Training today"), money(training / 365)],
              [tr("Trainees"), trainees],
              [
                tr("Onboarding"),
                tr("{0} days", Math.ceil(onboardingDays(support))),
              ],
            ]}
          />
        </Box>
      )}
    </>
  );
}
