import { useEffect, useState } from "react";
import { ArrowRight, ArrowLeft, Trophy, Download } from "lucide-react";
import { Help } from "../../components/Help";
import { balance, world, openInterview, type Game } from "../../engine/model";
import {
  challenges,
  rankedSeed,
  horizons,
  leaderboard,
  type Result,
} from "../../engine/campaign";
import { archivedRows, useGame } from "../../stores/game";
import { money, pct, scoreMoney } from "../../lib/format";
import { report } from "../../engine/tick";
import { snapshot } from "../../stores/archive";
import { CompanyTimeline } from "./CompanyTimeline";
import { GlobalBoard } from "./SharedScores";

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
  const items = [...g.lineHistory.map((l) => l.items), g.y.items];
  const expense = (k: string) =>
    items.reduce((sum, v) => sum + (v?.[k] ?? 0), 0);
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
    "Combined ratio": r.premium
      ? pct((100 * (r.claims + r.costs)) / r.premium)
      : "—",
    "Market share": pct((100 * r.policies) / g.p.population),
    "Active policies": r.policies.toLocaleString(),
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
        Back to results
      </button>
      <h2>{r.name}</h2>
      <p>
        {r.ending} · {r.mode} · {r.years} years · Day {r.day} ·{" "}
        {world.cities[r.office]?.name} · Seed {r.seed} · v{r.version}
      </p>
      <strong className={r.profit < 0 ? "bad" : "good"}>
        {scoreMoney(r.profit)} cumulative net profit
      </strong>
      <dl>
        {Object.entries(entries).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <h3>Portfolio</h3>
      <p>
        {g.lines
          .flatMap((l, i) =>
            l.active ? [world.lines[i] + " " + l.active.toLocaleString()] : [],
          )
          .join(" · ") || "No active policies"}
      </p>
      <h3>Company timeline</h3>
      <CompanyTimeline game={g} />
      <h3>Financial history</h3>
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
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periods.map((y, i) => (
              <tr key={i}>
                <td>
                  Year {y.year}
                  {i >= g.period ? " (partial)" : ""}
                </td>
                <td>{money(y.premium)}</td>
                <td>{money(y.claims)}</td>
                <td>{y.combined === null ? "—" : pct(y.combined)}</td>
                <td>{money(y.profit)}</td>
                <td>{pct(y.solvency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="secondary" onClick={download}>
        <Download size={16} />
        Export full company state
      </button>
    </div>
  );
}
export function Results({ history }: { history: boolean }) {
  const g = useGame();
  const [rows, setRows] = useState<Result[]>(),
    [years, setYears] = useState<number>(
      horizons.find((y) => y === g.campaign?.years) ?? 5,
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
        {history ? "Company history" : "Leaderboards"}
        <Help label={history ? "company history" : "leaderboards"}>
          {history
            ? "Open a completed, failed or retired company on this device to inspect its final state."
            : "Global shows scores players have shared. Local includes every qualifying finish on this device. Scores rank by cumulative net profit for each duration and balance version."}
        </Help>
      </h2>
      {!history && (
        <div className="boardActions">
          <div className="boardSwitch">
            <button aria-pressed={global} onClick={() => setGlobal(true)}>
              Global
            </button>
            <button aria-pressed={!global} onClick={() => setGlobal(false)}>
              Local
            </button>
          </div>
          <div className="boardSwitch">
            {horizons.map((n) => (
              <button
                key={n}
                aria-pressed={years === n}
                onClick={() => setYears(n)}
              >
                {n} years
              </button>
            ))}
          </div>
          <select
            aria-label="Balance version"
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
                Balance {v}
              </option>
            ))}
          </select>
        </div>
      )}
      {!history && version === balance.version && (
        <p className="boardTarget">
          Seed {rankedSeed(years)} · Challenge target{" "}
          {money(challenges.find((c) => c.years === years)!.target)}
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
          {error}
        </p>
      ) : !list ? (
        <p>Loading results…</p>
      ) : list.length === 0 ? (
        <div className="boardBlank">
          <Trophy />
          <h3>{history ? "No archived companies yet" : "No scores yet"}</h3>
          <p>
            {history
              ? "Your first result will appear when the company closes."
              : "Complete a " +
                years +
                "-year ranked campaign with profitable underwriting and active policies to set the first score."}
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
            <span>
              <strong>{r.name}</strong>
              <em>
                {world.cities[r.office]?.name} · Seed {r.seed} · {r.years}y ·{" "}
                {r.mode}
              </em>
            </span>
            <span>
              {r.ending}
              <em>
                Day {r.day} · {r.policies.toLocaleString()} policies
              </em>
            </span>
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
