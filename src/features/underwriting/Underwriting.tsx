import {
  MessageSquareWarning,
  ShieldCheck,
  ShieldAlert,
  Scale,
  TriangleAlert,
} from "lucide-react";
import { Help } from "../../components/Help";
import { Acceptance } from "./Acceptance";
import { Findings } from "../../components/Findings";
import { biased } from "../../engine/underwriting";
import { operationsPaused, operationsResume } from "../../engine/systems";
import { useGame, rule } from "../../stores/game";
import { date } from "../../lib/format";
import { shortWatch, world } from "../../engine/model";
import { practiceHelp } from "./ruleHelp";
import { Toggle } from "../../components/Toggle";
import { Slider } from "../../components/Slider";
import type { ReactNode } from "react";

function RiskCard({ title, severity, active, detail, children }: {
  title: string;
  severity: "Illegal" | "Unethical";
  active: boolean;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <section className={`box uwRisk${active ? " uwActive" : ""}`} data-severity={severity}>
      <h3>
        <TriangleAlert size={18} />{title}
        <small>{severity}<Help label={title}>
          {severity === "Unethical"
            ? "Each active practice costs 1 ethics point per day, hurts your reputation and raises complaint risk."
            : "Each active violation costs 2 ethics points per day and raises the risk of complaints and sanctions."}
          {detail && " " + detail}
        </Help></small>
      </h3>
      {children}
    </section>
  );
}

export function Underwriting() {
  const g = useGame(),
    r = g.rules;
  const exclusions = biased(r);
  const practices = world.illegal.filter(([k]) => r[k]).length;
  const violations = practices + Number(exclusions);
  const warned = !g.ending && g.audit.reports.some((report) => report.outcome === "Warning");
  const ViolationIcon = violations ? ShieldAlert : ShieldCheck;
  const help = practiceHelp(g.p);
  const option = ([key, title]: string[]) => (
    <Toggle
      key={key}
      title={title}
      info={help[key]}
      value={!!r[key]}
      set={(n) => rule(key, +n)}
    />
  );
  return (
    <div className="underwriting">
      <section className="box uwCompliance" aria-label="Compliance">
        <div className="uwMetrics">
          <div className={g.complaints ? "amber" : ""}>
            <MessageSquareWarning size={19} /><span>Complaints</span><strong>{g.complaints.toLocaleString()}</strong>
          </div>
          <div className={g.step >= 2 ? "bad" : g.step || warned ? "amber" : "good"}>
            <Scale size={19} /><span>Regulator action</span><strong>{world.steps[g.step]}</strong>
          </div>
          <div className={violations ? "bad" : "good"}>
            <ViolationIcon size={19} /><span>Active violations</span><strong>{violations}</strong>
          </div>
        </div>
        <div className={warned ? "uwAudit warned" : "uwAudit"}>
          <b>Regulator audits<Help label="Regulator audits">Low ethics, complaints and short positions worth at least {shortWatch * 100}% of capital raise audit risk. Compliance staff lower it. Legal trades alone are allowed. Stopping misconduct leaves past evidence on file.</Help></b>
          <p>First violation → warning · Further violations → licence revoked</p>
          {warned && <p className="bad" role="alert">Formal warning on file. Correct any ongoing violations before resuming.</p>}
        </div>
        {g.audit.reports.length > 0 && (
          <details className="uwReports">
            <summary>Audit history ({g.audit.reports.length})</summary>
            {[...g.audit.reports].reverse().map((report) => (
              <details key={report.day}>
                <summary>{date(report.day)} · {report.outcome} · {report.complaints} total complaints</summary>
                <Findings report={report} />
              </details>
            ))}
          </details>
        )}
      </section>
      <h2>Underwriting desk</h2>
      <Acceptance />
      <h2>Ethics &amp; misconduct</h2>
      <div className="split">
        <div className="stack">
          <RiskCard
            title="Discriminatory exclusions"
            severity="Illegal"
            active={exclusions}
            detail="All age and province bans together count as one violation. Each refusal leaves audit evidence."
          >
            <p className="bad">
              Illegal bans · Each refusal costs reputation and triggers a complaint. Risk of suspension.
            </p>
            <p>
              {g.desk.biased.toLocaleString()} policies refused by these bans
            </p>
            <Slider
              title="Minimum age"
              min={18}
              max={r.max}
              value={r.min}
              set={(n) => rule("min", n)}
            />
            <Slider
              title="Maximum age"
              min={r.min}
              max={90}
              value={r.max}
              set={(n) => rule("max", n)}
            />
            <fieldset className="uwProvinces">
              <legend>Refuse all postcodes in selected provinces</legend>
              {world.cities.map((c, i) => (
                <label key={c.label}>
                  <input type="checkbox" checked={!!r["block" + i]}
                    onChange={(e) => rule("block" + i, +e.target.checked)} />
                  {c.label}
                </label>
              ))}
            </fieldset>
          </RiskCard>
          <RiskCard title="Customer treatment" severity="Unethical" active={world.traits.some(([k]) => r[k])}>
            {world.traits.map(option)}
          </RiskCard>
        </div>
        <RiskCard title="Illegal practices" severity="Illegal" active={practices > 0}>
          <p className="bad">These practices can lead to fines, suspension or permanent licence revocation.</p>
          {world.illegal.map(option)}
          {operationsPaused(g) && (
            <p className="bad">Cyber incident · Direct sales paused until {date(operationsResume(g) - 1)}. Renewals continue.</p>
          )}
          {g.suspended > g.day && (
            <p className="bad">New sales suspended until {date(g.suspended)}.</p>
          )}
        </RiskCard>
      </div>
    </div>
  );
}
