import { Plus, Minus } from "lucide-react";
import { hrSupport, onboardingDays, yearlyDevelopment } from "../../engine/hr";
import { Help } from "../../components/Help";
import { officeBenefits } from "../../engine/growth";
import { efficiency, satisfaction } from "../../engine/systems";
import { salary } from "../../engine/markets";
import { useGame, dispatch, rule } from "../../stores/game";
import { money, pct } from "../../lib/format";
import { world } from "../../engine/model";
import { Summary } from "../../components/Summary";
import { Box } from "../../components/Box";
import { Table } from "../../components/Table";
import { Slider } from "../../components/Slider";

export function Workforce() {
  const g = useGame(),
    support = hrSupport(g),
    t = g.teams;
  const pay = (i: number) => salary(g.p, i);
  return (
    <>
      <Summary
        items={{
          Employees: t.reduce((s, x) => s + x.count, 0),
          "Annual payroll": money(
            t.reduce((s, x, i) => s + x.count * pay(i), 0),
          ),
          "Base hiring skill": world.cities[g.office].talent + " / 5",
          "Staff satisfaction": Math.round(satisfaction(g)) + " / 100",
        }}
      />
      <Box title="Departments">
        <p>Hiring · 7 days’ pay <span> · Severance · 30 days’ pay</span>
          <Help label="staffing">Consultants advise after 30 days on staff. {officeBenefits[g.office]}</Help>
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
                {world.teams[i]}
                <Help label={world.teams[i]}>
                  {
                    [
                      "Risk selection",
                      "Settlement speed",
                      "Fraud detection",
                      "Case hints, offers and maps",
                      "Customer approval",
                      "Regulator risk",
                      "Each HR employee supports 20 staff. Skill and sick leave affect recruitment, retention, development and onboarding.",
                      "More precise market forecasts",
                      "Roadmap capacity and success",
                    ][i]
                  }
                </Help>
              </td>
              <td>
                <div className="count">
                  <button
                    title={"Remove " + world.teams[i]}
                    disabled={!x.count}
                    onClick={() =>
                      dispatch({ kind: "staff", team: i, delta: -1 })
                    }
                  >
                    <Minus size={14} />
                  </button>
                  {x.count}
                  <button
                    title={"Hire " + world.teams[i]}
                    onClick={() =>
                      dispatch({ kind: "staff", team: i, delta: 1 })
                    }
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </td>
              <td>{x.skill.toFixed(1)} / 5</td>
              <td className={x.load > g.p.load ? "bad" : ""}>
                {!x.count
                  ? "Unstaffed"
                  : pct(100 * x.load) + (x.load > g.p.load ? " High" : "")}
              </td>
              <td
                className={efficiency(g, i) < 0.9 ? "bad" : ""}
                title="Output per employee including systems and onboarding"
              >
                {Math.round(100 * efficiency(g, i))}%
              </td>
              <td>{pct(100 * x.sick)}</td>
              <td>{money(pay(i))}</td>
            </tr>
          ))}
        </Table>
      </Box>
      <Box title="Professional development">
        <p>
          HR support {pct(100 * support)} · Up to +{support.toFixed(2)} starting skill
          for non-HR hires · {pct(50 * support)} less sick leave growth and faster recovery.
          New hires start at 75% output and reach full output after {Math.ceil(onboardingDays(support))} days at current support.
        </p>
        <Slider
          title="Annual training per employee"
          min={0}
          max={30000}
          step={1000}
          value={g.rules.training}
          unit=" €"
          set={(n) => rule("training", n)}
        />
        <p>
          Staff gain {yearlyDevelopment(g).toFixed(2)} skill points
          per year including HR coaching, up to 5.
        </p>
      </Box>
    </>
  );
}
