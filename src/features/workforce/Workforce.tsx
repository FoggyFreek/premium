import { CircleAlert, Plus, Minus } from "lucide-react";
import {
  annualSkillLoss,
  hrSupport,
  maintenanceSetting,
  trainingStep,
  onboardingDays,
  trainingRate,
  yearlyDevelopment,
} from "../../engine/hr";
import { Help } from "../../components/Help";
import { officeBenefits } from "../../engine/growth";
import { efficiency, satisfaction } from "../../engine/systems";
import { salary } from "../../engine/markets";
import { useGame, dispatch, rule } from "../../stores/game";
import { money, pct, decimal } from "../../lib/format";
import { world } from "../../engine/model";
import { Summary } from "../../components/Summary";
import { Box } from "../../components/Box";
import { Table } from "../../components/Table";
import { Slider } from "../../components/Slider";
import { translator } from "../../lib/i18n";

const tr = translator("workforce");

export function Workforce() {
  const g = useGame(),
    support = hrSupport(g),
    t = g.teams;
  const pay = (i: number) => salary(g.p, i);
  const trainees = t.reduce(
    (sum, x, i) => sum + (trainingRate(g, i) ? x.count : 0),
    0,
  );
  const training = trainees * g.rules.training;
  const net = yearlyDevelopment(g, support) - annualSkillLoss;
  const maintain = maintenanceSetting(g);
  return (
    <>
      <Summary
        items={{
          Employees: t.reduce((s, x) => s + x.count, 0),
          "Annual payroll": money(
            t.reduce((s, x, i) => s + x.count * pay(i), training),
          ),
          "Base hiring skill": world.cities[g.office].talent + " / 5",
          "Staff satisfaction": Math.round(satisfaction(g)) + " / 100",
        }}
      />
      <Box title={tr("Departments")}>
        <p>
          {tr("Hiring · 7 days’ pay")}{" "}
          <span> {tr("· Severance · 30 days’ pay")}</span>
          <Help label={tr("staffing")}>
            {tr("Consultants advise after 30 days on staff.")}{" "}
            {tr(officeBenefits[g.office])}
          </Help>
        </p>
        <Table
          head={[
            "Department",
            "Staff",
            "Skill",
            "Workload",
            "Output",
            "Sick leave",
            "Salary / yr",
          ]}
        >
          {t.map((x, i) => (
            <tr key={i}>
              <td>
                {tr(world.teams[i])}
                <Help label={tr(world.teams[i])}>
                  {tr(
                    [
                      "Risk selection",
                      "Settlement speed",
                      "Fraud detection",
                      "Case hints, offers and maps",
                      "Customer approval",
                      "Regulator risk",
                      "Each HR employee supports 20 staff. Skill and sick leave affect recruitment, retention, development and onboarding.",
                      "More precise market forecasts",
                      "Adjust sprint capacity in R&D to change development speed and workload. Click Safe there to give the team time to recover.",
                    ][i],
                  )}
                </Help>
              </td>
              <td>
                <div className="count">
                  <button
                    title={tr("Remove {0}", tr(world.teams[i]))}
                    disabled={!x.count}
                    onClick={() =>
                      dispatch({ kind: "staff", team: i, delta: -1 })
                    }
                  >
                    <Minus size={14} />
                  </button>
                  {x.count}
                  <button
                    title={tr("Hire {0}", tr(world.teams[i]))}
                    onClick={() =>
                      dispatch({ kind: "staff", team: i, delta: 1 })
                    }
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </td>
              <td>
                {x.skill < 5 && x.skill >= 4.95
                  ? tr("4.9+")
                  : decimal(x.skill, 1)}{" "}
                / 5
              </td>
              <td className={x.load > g.p.load ? "bad" : ""}>
                {tr(
                  !x.count
                    ? "Unstaffed"
                    : pct(100 * x.load) +
                        (x.load > g.p.load ? tr(" High") : ""),
                )}
              </td>
              <td
                className={efficiency(g, i) < 0.9 ? "bad" : ""}
                title={tr(
                  "Output per employee including systems and onboarding",
                )}
              >
                {Math.round(100 * efficiency(g, i))}%
              </td>
              <td>{pct(100 * x.sick)}</td>
              <td>{money(pay(i))}</td>
            </tr>
          ))}
        </Table>
      </Box>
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
            {tr("New hires start at 75% output and reach full output in")}{" "}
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
          max={30000}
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
        <p>
          {tr("HR support")} <strong>{pct(100 * support)}</strong>{" "}
          {tr("· Net skill below 5")}{" "}
          <strong>
            {net > 0 ? "+" : ""}
            {decimal(net, 2)} {tr("/ year")}
          </strong>{" "}
          {tr("· Training today")} <strong>{money(training / 365)}</strong>{" "}
          {tr("for")} {trainees} {tr(trainees === 1 ? "employee" : "employees")}
        </p>
      </Box>
    </>
  );
}
