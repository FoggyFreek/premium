import {
  CalendarDays,
  ChevronRight,
  MessageSquareWarning,
  ShieldCheck,
  ShieldAlert,
  Scale,
  TriangleAlert,
} from "lucide-react";
import { Help } from "../../components/Help";
import { Acceptance } from "./Acceptance";
import { Findings } from "../../components/Findings";
import { Pagination } from "../../components/Pagination";
import {
  complaintFinding,
  complaintSources,
  recentComplaints,
} from "../../engine/audit";
import { biased } from "../../engine/underwriting";
import { rumourEthicsLoss, rumourReputationLoss } from "../../engine/conduct";
import { operationsPaused, operationsResume } from "../../engine/systems";
import {
  openUnderwriting,
  rule,
  underwritingView,
  useGame,
} from "../../stores/game";
import { date, grouped, pct } from "../../lib/format";
import { shortWatch, world } from "../../engine/model";
import { practiceHelp } from "./ruleHelp";
import { Toggle } from "../../components/Toggle";
import { Slider } from "../../components/Slider";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { translator } from "../../lib/i18n";

const tr = translator("underwriting");

function RiskCard({
  title,
  severity,
  active,
  detail,
  children,
}: {
  title: string;
  severity: "Illegal" | "Unethical";
  active: boolean;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`box uwRisk${active ? " uwActive" : ""}`}
      data-severity={severity}
    >
      <h3>
        <TriangleAlert size={18} />
        {tr(title)}
        <small>
          {tr(severity)}
          <Help label={tr(title)}>
            {tr(
              severity === "Unethical"
                ? "Each active practice costs 1 ethics point per month, hurts your reputation and raises complaint risk."
                : "Each active violation costs 2 ethics points per month and raises the risk of complaints and sanctions.",
            )}
            {tr(detail && " " + detail)}
          </Help>
        </small>
      </h3>
      {children}
    </section>
  );
}

export function Underwriting() {
  const g = useGame();
  const view = underwritingView;
  useLayoutEffect(() => {
    document.querySelector(".page")?.scrollTo?.(0, 0);
  }, [view]);
  return (
    <div className="underwriting">
      <div
        className="viewSwitch"
        role="group"
        aria-label={tr("Underwriting & compliance")}
      >
        {(["Underwriter", "Compliance"] as const).map((name) => (
          <button
            key={name}
            aria-pressed={view === name}
            onClick={() => openUnderwriting(name)}
          >
            {tr(name)}
          </button>
        ))}
      </div>
      {operationsPaused(g) && (
        <p className="bad">
          {tr("Cyber incident · Direct sales paused until")}{" "}
          {date(operationsResume(g) - 1)}
          {tr(". Renewals continue.")}
        </p>
      )}
      {g.suspended > g.day && (
        <p className="bad">
          {tr("New sales suspended until")} {date(g.suspended)}.
        </p>
      )}
      {view === "Underwriter" ? <Acceptance /> : <Compliance />}
    </div>
  );
}

function ComplaintBreakdown() {
  const g = useGame();
  const counts = g.audit.complaintStats?.counts;
  const causes = Object.entries(complaintSources).map(([key, label]) => ({
    label: tr(label),
    count: counts?.[key as keyof typeof complaintSources] ?? 0,
  }));
  const unclassified =
    g.complaints - causes.reduce((sum, row) => sum + row.count, 0);
  if (unclassified > 0)
    causes.push({ label: tr("Unclassified"), count: unclassified });
  causes.sort((a, b) => b.count - a.count);
  return (
    <section className="box" aria-label={tr("Complaints by cause")}>
      <h3>{tr("Complaints by cause · all time")}</h3>
      <dl className="uwSources">
        {causes.map(({ label, count }) => {
          const share = g.complaints ? (100 * count) / g.complaints : 0;
          return (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <span className="uwShare" aria-hidden="true">
                  <span style={{ width: share + "%" }} />
                </span>
                <b className={count ? "amber" : ""}>{grouped(count)}</b>
                <span>{pct(share)}</span>
              </dd>
            </div>
          );
        })}
      </dl>
      <p>
        {tr("Rumours")} <b>{grouped(g.audit.rumours ?? 0)}</b>
        <Help label={tr("Rumours")}>
          {tr(
            "Each story customers share costs {0} ethics and {1} reputation. Rumours alone never count as complaints or audit evidence.",
            grouped(rumourEthicsLoss),
            grouped(rumourReputationLoss),
          )}
        </Help>
      </p>
    </section>
  );
}

function AuditHistory({ warned }: { warned: boolean }) {
  const { reports } = useGame().audit;
  const [page, setPage] = useState(1);
  const perPage = 4;
  const end = reports.length - (page - 1) * perPage;
  const entries = reports.slice(Math.max(0, end - perPage), end).reverse();
  return (
    <section className="box uwReports" aria-label={tr("Audit history")}>
      <h3>
        {tr("Audit history")} ({grouped(reports.length)})
      </h3>
      {warned && (
        <p className="uwAudit bad" role="alert">
          {tr(
            "Formal warning on file. Correct any ongoing violations before resuming.",
          )}
        </p>
      )}
      {!reports.length && <p>{tr("No audits yet.")}</p>}
      {entries.map((report) => (
        <details key={report.day}>
          <summary>
            <ChevronRight size={16} aria-hidden="true" />
            <span>{date(report.day)}</span>
            <b className={report.outcome === "Clear" ? "good" : "bad"}>
              {tr(report.outcome)}
            </b>
            <span>
              {grouped(report.complaints)} {tr("total complaints")}
            </span>
          </summary>
          <Findings report={report} />
        </details>
      ))}
      <Pagination
        page={page}
        pages={Math.ceil(reports.length / perPage)}
        setPage={setPage}
      />
    </section>
  );
}

function Compliance() {
  const g = useGame(),
    r = g.rules;
  const exclusions = biased(r);
  const practices = world.illegal.filter(([k]) => r[k]).length;
  const recent = Math.floor(recentComplaints(g));
  const finding = complaintFinding(g);
  const violations = practices + Number(exclusions);
  const warned =
    !g.ending && g.audit.reports.some((report) => report.outcome === "Warning");
  const ViolationIcon = violations ? ShieldAlert : ShieldCheck;
  const help = practiceHelp(g.p);
  const option = ([key, title]: string[]) => (
    <Toggle
      key={key}
      title={tr(title)}
      info={tr(help[key])}
      value={!!r[key]}
      set={(n) => rule(key, +n)}
    />
  );
  return (
    <>
      <section className="box" aria-label={tr("Compliance")}>
        <div className="statCards uwMetrics">
          <div>
            <MessageSquareWarning size={19} />
            <span>{tr("Complaints · all time")}</span>
            <strong>{grouped(g.complaints)}</strong>
          </div>
          <div className={finding.excessive ? "bad" : recent ? "amber" : ""}>
            <CalendarDays size={19} />
            <span>
              {tr("Complaints in 12 months")}
              <Help label={tr("Complaint threshold")}>
                {tr(
                  "About {0} recent complaints await review. At {1} or more, the regulator automatically audits your company at the end of the day. You get a formal warning. If you already have a warning, you lose your licence.",
                  grouped(finding.count),
                  grouped(finding.threshold),
                )}
              </Help>
            </span>
            <strong>≈ {grouped(recent)}</strong>
          </div>
          <div
            className={
              g.step >= 2 ? "bad" : g.step || warned ? "amber" : "good"
            }
          >
            <Scale size={19} />
            <span>
              {tr("Regulator action")}
              <Help label={tr("Regulator audits")}>
                {tr(
                  "Low ethics, complaints from the last 12 months and short positions worth at least",
                )}{" "}
                {shortWatch * 100}
                {tr(
                  "% of capital raise audit risk. Compliance staff lower it. Stopping misconduct leaves past evidence on file. Fines scale with findings, even at the first and final audits.",
                )}
              </Help>
            </span>
            <strong>{tr(world.steps[g.step])}</strong>
          </div>
          <div className={violations ? "bad" : "good"}>
            <ViolationIcon size={19} />
            <span>{tr("Active violations")}</span>
            <strong>{violations}</strong>
          </div>
        </div>
      </section>
      <div className="split uwDetails">
        <ComplaintBreakdown />
        <AuditHistory key={g.audit.reports.length} warned={warned} />
      </div>
      <h2>{tr("Ethics & misconduct")}</h2>
      <div className="split">
        <div className="stack">
          <RiskCard
            title={tr("Discriminatory exclusions")}
            severity="Illegal"
            active={exclusions}
            detail="All age and province bans together count as one violation. Each refusal leaves audit evidence."
          >
            <p className="bad">
              {tr(
                "Illegal bans · Each refusal costs reputation and triggers a complaint. Risk of suspension.",
              )}
            </p>
            <p>
              {grouped(g.desk.biased)} {tr("policies refused by these bans")}
            </p>
            <Slider
              title={tr("Minimum age")}
              min={18}
              max={r.max}
              value={r.min}
              set={(n) => rule("min", n)}
            />
            <Slider
              title={tr("Maximum age")}
              min={r.min}
              max={90}
              value={r.max}
              set={(n) => rule("max", n)}
            />
            <fieldset className="uwProvinces">
              <legend>
                {tr("Refuse all postcodes in selected provinces")}
              </legend>
              {world.cities.map((c, i) => (
                <label key={c.label}>
                  <input
                    type="checkbox"
                    checked={!!r["block" + i]}
                    onChange={(e) => rule("block" + i, +e.target.checked)}
                  />
                  {tr(c.label)}
                </label>
              ))}
            </fieldset>
          </RiskCard>
          <RiskCard
            title={tr("Customer treatment")}
            severity="Unethical"
            active={world.traits.some(([k]) => r[k])}
          >
            {world.traits.map(option)}
          </RiskCard>
        </div>
        <RiskCard
          title={tr("Illegal practices")}
          severity="Illegal"
          active={practices > 0}
        >
          <p className="bad">
            {tr(
              "These practices can lead to fines, suspension or permanent licence revocation.",
            )}
          </p>
          {world.illegal.map(option)}
        </RiskCard>
      </div>
    </>
  );
}
