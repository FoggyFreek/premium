import { challenges, marketShare } from "../../config/challenges";
import { ShareBar } from "../../components/Metrics";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowLeft, Trophy, Download } from "lucide-react";
import { Help } from "../../components/Help";
import { balance, world, openInterview, type Game } from "../../engine/model";
import {
  rankedSeed,
  horizons,
  leaderboard,
  type Result,
} from "../../engine/campaign";
import { archivedRows, useGame } from "../../stores/game";
import { money, pct, scoreMoney, grouped, goalPercent } from "../../lib/format";
import { splitCosts } from "../../engine/performance";
import { report } from "../../engine/tick";
import { snapshot } from "../../stores/archive";
import { CompanyTimeline } from "./CompanyTimeline";
import { GlobalBoard } from "./SharedScores";
import { ScoreRatings } from "./ScoreRatings";
import { RankedGoal } from "./RankedGoal";
import { translator } from "../../lib/i18n";
import { CompanyLogo } from "../../components/CompanyLogo";

const tr = translator("company");

function Details({
  row: r,
  g,
  back,
}: {
  row: Result;
  g: Game;
  back: () => void;
}) {
  const periods =
    g.day % 365 && g.reports.length === g.period
      ? [...g.reports, report(g)]
      : g.reports;
  const items: Record<string, number> = {};
  for (const year of [...g.lineHistory.map((l) => l.items), g.y.items])
    for (const k in year) items[k] = (items[k] ?? 0) + year[k];
  const expense = (k: string) => items[k] ?? 0;
  const { operating } = splitCosts(r.costs, items);
  const challenge =
    r.mode === "ranked" && r.version === balance.version
      ? challenges.find((c) => c.years === r.years)
      : undefined;
  const share = marketShare(r.policies, g.p.population);
  const entries = {
    "Earned premiums": money(r.premium),
    "Incurred claims": money(r.claims),
    "Costs net of recoveries": money(r.costs),
    "Underwriting profit": money(r.premium - r.claims - r.costs),
    "Investment result": money(r.investments),
    Capital: money(r.capital),
    Cash: money(r.cash),
    "Required capital": money(r.required),
    Solvency: pct(r.solvency),
    "Loss ratio": r.premium ? pct((100 * r.claims) / r.premium) : "—",
    "Combined ratio": challenge
      ? goalPercent(r.cumulativeCOR, 100)
      : r.premium
        ? pct((100 * (r.claims + operating)) / r.premium)
        : "—",
    "Market share": challenge
      ? goalPercent(share, challenge.minShare)
      : pct(share),
    "Active policies": grouped(r.policies),
    Employees: g.teams.reduce((s, t) => s + t.count, 0),
    "Projects delivered": Object.keys(g.rd.done).length,
    "Measures unlocked": g.unlocked.length,
    Reputation: Math.round(r.rep),
    Ethics: Math.round(r.ethics),
    "Regulator step": r.step,
    "Signed partners": g.offers.filter((o) => o.state === "signed").length,
    "Investment value": money(r.invested),
    "Treaty premiums": money(expense("xlPremium") + expense("stopPremium")),
    "Cash recovered": money(-expense("xlRecovery") - expense("stopRecovery")),
    "Open claims":
      g.queue.length + g.partnerQueue.length + Number(!!openInterview(g)),
  };
  function download() {
    const link = document.createElement("a");
    link.download = "premium-" + r.id + ".json";
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify({ result: r, company: g })], {
        type: "application/json",
      }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <div className="companyDetail">
      <button onClick={back}>
        <ArrowLeft size={16} />
        {tr("Back to results")}
      </button>
      <h2>
        {r.logo && <CompanyLogo logo={r.logo} size={34} />}
        {r.name}
      </h2>
      <p>
        {tr(r.ending)} · {tr(r.mode)} · {r.years} {tr("years · Day")} {r.day} ·{" "}
        {world.cities[r.office]?.name} {tr("· Seed")} {r.seed} {tr("· v")}
        {r.version}
      </p>
      <strong className={r.profit < 0 ? "bad" : "good"}>
        {scoreMoney(r.profit)} {tr("cumulative net profit")}
      </strong>
      <dl>
        {Object.entries(entries).map(([k, v]) => (
          <div key={k}>
            <dt>{tr(k)}</dt>
            <dd>{tr(v)}</dd>
          </div>
        ))}
      </dl>
      <h3>{tr("Portfolio")}</h3>
      {g.lines.some((l) => l.active) ? (
        <dl>
          {g.lines.map(
            (l, i) =>
              l.active > 0 && (
                <div key={i}>
                  <dt>{tr(world.lines[i])}</dt>
                  <dd>{grouped(l.active)}</dd>
                  <ShareBar share={l.active / g.policies} />
                </div>
              ),
          )}
        </dl>
      ) : (
        <p>{tr("No active policies")}</p>
      )}
      <h3>{tr("Company timeline")}</h3>
      <CompanyTimeline game={g} />
      <h3>{tr("Financial history")}</h3>
      <div className="table">
        <table>
          <thead>
            <tr>
              {[
                "Period",
                "Premium",
                "Incurred",
                "Combined",
                "Profit",
                "Solvency",
              ].map((v) => (
                <th key={v}>{tr(v)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periods.map((y, i) => (
              <tr key={i}>
                <td>
                  {tr("Year")} {y.year}
                  {tr(i >= g.period ? " (partial)" : "")}
                </td>
                <td>{money(y.premium)}</td>
                <td>{money(y.claims)}</td>
                <td>{tr(y.combined === null ? "—" : pct(y.combined))}</td>
                <td>{money(y.profit)}</td>
                <td>{pct(y.solvency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="secondary" onClick={download}>
        <Download size={16} />
        {tr("Export full company state")}
      </button>
    </div>
  );
}
export function Results({ history }: { history: boolean }) {
  const g = useGame();
  const [rows, setRows] = useState<Result[]>(),
    [years, setYears] = useState<number>(
      horizons.find((y) => y === g.campaign?.years) ?? horizons[0],
    ),
    [version, setVersion] = useState(String(balance.version)),
    [global, setGlobal] = useState(!history),
    [versions, setVersions] = useState<string[]>([]),
    [error, setError] = useState(""),
    [detail, select] = useState<{ row: Result; g: Game }>();
  useEffect(() => {
    archivedRows()
      .then(setRows)
      .catch(() =>
        setError(
          "Local company history is unavailable. Check your browser storage.",
        ),
      );
  }, []);
  const list =
    rows &&
    (history
      ? [...rows].sort((a, b) => (b.finished ?? 0) - (a.finished ?? 0))
      : leaderboard(rows, years, version));
  if (detail) return <Details {...detail} back={() => select(undefined)} />;
  return (
    <div className="companyResults">
      <h2>
        {tr(history ? "Company history" : "Leaderboards")}
        <Help label={tr(history ? "company history" : "leaderboards")}>
          {tr(
            history
              ? "Open a completed, failed or retired company on this device to inspect its final state."
              : "Global shows shared results. Local shows qualifying finishes on this device. Within each term and version, the highest sum of ethics and reputation wins. Net profit breaks ties.",
          )}
        </Help>
      </h2>
      {!history && (
        <div className="boardActions">
          <div className="boardSwitch">
            <button aria-pressed={global} onClick={() => setGlobal(true)}>
              {tr("Global")}
            </button>
            <button aria-pressed={!global} onClick={() => setGlobal(false)}>
              {tr("Local")}
            </button>
          </div>
          <div className="boardSwitch">
            {horizons.map((n) => (
              <button
                key={n}
                aria-pressed={years === n}
                onClick={() => setYears(n)}
              >
                {n} {tr("years")}
              </button>
            ))}
          </div>
          <select
            aria-label={tr("Balance version")}
            value={version}
            onChange={(e) => setVersion(e.target.value)}
          >
            {[
              ...new Set([
                String(balance.version),
                ...versions,
                ...(rows ?? []).filter((r) => r.eligible).map((r) => r.version),
              ]),
            ].map((v) => (
              <option key={v} value={v}>
                {tr("Balance")} {tr(v)}
              </option>
            ))}
          </select>
        </div>
      )}
      {!history && version === balance.version && (
        <p className="boardTarget">
          <strong>{tr("Ranked score = ethics + reputation")}</strong>
          <span>
            {tr("Seed")} {rankedSeed(years)}
          </span>
          <span>
            <RankedGoal years={years} />
          </span>
        </p>
      )}
      {global ? (
        <GlobalBoard
          key={years + "/" + version}
          years={years}
          version={version}
          local={list ?? []}
          current={version === balance.version}
          onVersions={setVersions}
        />
      ) : error ? (
        <p role="alert" className="bad">
          {tr(error)}
        </p>
      ) : !list ? (
        <p>{tr("Loading results…")}</p>
      ) : list.length === 0 ? (
        <div className="boardBlank">
          <Trophy />
          <h3>{tr(history ? "No archived companies yet" : "No scores yet")}</h3>
          <p>
            {history
              ? tr("Your first result will appear when the company closes.")
              : tr(
                  "Meet the goals of the {0}-year ranked challenge to set the first score.",
                  years,
                )}
          </p>
        </div>
      ) : (
        list.map((r, i) => (
          <button
            className="companyRow"
            key={r.id}
            onClick={async () => {
              try {
                select({ g: await snapshot(r.id), row: r });
              } catch {
                setError("Could not read the archived company.");
              }
            }}
          >
            {!history && <b>#{i + 1}</b>}
            {r.logo && <CompanyLogo logo={r.logo} size={32} />}
            <span>
              <strong>{r.name}</strong>
              <em className="scoreMeta">
                <span>{world.cities[r.office]?.name}</span>
                <span>
                  {tr("Seed")} {r.seed}
                </span>
                <span>{tr("{0} years", r.years)}</span>
                <span>{tr(r.mode)}</span>
              </em>
            </span>
            <span>
              {tr(r.ending)}
              <em className="scoreMeta">
                <span>
                  {tr("Day")} {r.day}
                </span>
                <span>
                  {grouped(r.policies)} {tr("policies")}
                </span>
              </em>
            </span>
            <ScoreRatings ethics={r.ethics} reputation={r.rep} />
            <strong className={r.profit < 0 ? "bad" : "good"}>
              {scoreMoney(r.profit)}
            </strong>
            <ArrowRight size={16} />
          </button>
        ))
      )}
    </div>
  );
}
