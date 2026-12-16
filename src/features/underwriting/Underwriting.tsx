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
import { useGame, rule } from "../../stores/game";
import { date } from "../../lib/format";
import { world } from "../../engine/model";
import { Toggle } from "../../components/Toggle";
import { Slider } from "../../components/Slider";
import { Box } from "../../components/Box";

export function Underwriting() {
  const g = useGame(),
    r = g.rules;
  const violations = world.illegal.filter(([k]) => r[k]).length + Number(biased(r));
  const warned = !g.ending && g.audit.reports.some((report) => report.outcome === "Warning");
  const ViolationIcon = violations ? ShieldAlert : ShieldCheck;
  const option = ([key, title, info]: string[]) => (
    <Toggle
      key={key}
      title={title}
      info={info}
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
          <b>Regulator audits<Help label="Regulator audits">Low ethics, complaints and close scrutiny make audits more likely. Short positions of at least 10% of capital trigger scrutiny. Legal trading alone never causes a violation. Compliance staff reduce the risk.</Help></b>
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
          <section className="box uwRisk">
            <h3><TriangleAlert size={18} />Discriminatory exclusions <small>Evil</small></h3>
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
          </section>
          <Box title="Customer treatment">{world.traits.map(option)}</Box>
        </div>
          <section className="box uwRisk">
            <h3><TriangleAlert size={18} />Illegal practices</h3>
            <p className="bad">These practices can lead to fines, suspension or permanent licence revocation.</p>
            {world.illegal.map(option)}
            {g.suspended > g.day && (
              <p className="bad">New sales suspended until {date(g.suspended)}.</p>
            )}
          </section>
      </div>
    </div>
  );
}
