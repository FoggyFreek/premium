import { Help } from "./Help";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Trophy,
  Archive,
  FlaskConical,
  Download,
  X,
  ShieldCheck,
} from "lucide-react";
import {
  balance,
  defaults,
  world,
  type Game,
  type Params,
} from "./engine/model";
import {
  challenges,
  rankedSeed,
  extremes,
  horizons,
  leaderboard,
  sandboxFields,
  type Result,
} from "./engine/campaign";
import {
  archivedRows,
  archiveStatus,
  retryArchive,
  launch,
  useGame,
  money,
  pct,
} from "./store";
import { report } from "./engine/tick";
import { snapshot } from "./archive";
import { CompanyTimeline } from "./CompanyTimeline";

const fields = [
  "Starting cash (€)",
  "Reputation",
  "Starting products",
  "Base salary (€)",
  "Overhead (€)",
  "Reserve rate",
  "Fraud probability",
  "Claims capacity",
  "Catastrophe severity",
  "Trend strength",
  "Pile-up chance",
  "Theft spree chance",
  "Epidemic chance",
];
export const scoreMoney = (n: number) =>
  n.toLocaleString("en-IE", { style: "currency", currency: "EUR" });
export const sections = ["New company", "Leaderboards", "Company history"];
const icons = [Building2, Trophy, Archive];
function Skyline({ level }: { level: number }) {
  const heights = [
    [8, 14, 10, 26, 17, 9, 13, 6],
    [12, 19, 30, 18, 40, 28, 11, 21],
    [14, 27, 42, 35, 53, 24, 39, 19],
  ][level];
  return (
    <svg viewBox="0 0 124 60" aria-hidden="true">
      {heights.map((h, i) => (
        <g key={i} transform={`translate(${i * 15},${59 - h})`}>
          <path
            d={`M0 ${h}V0H12V${h}`}
            stroke="currentColor"
            fill="currentColor"
            fillOpacity=".08"
          />
          {Array.from({ length: Math.floor(h / 6) }, (_, j) => (
            <path
              key={j}
              d={`M3 ${4 + j * 6}h2m2 0h2`}
              stroke="currentColor"
              opacity=".8"
            />
          ))}
        </g>
      ))}
      <path d="M0 59H124" stroke="currentColor" />
    </svg>
  );
}
function SetupForm({ close }: { close: () => void }) {
  const g = useGame();
  const [name, setName] = useState(""),
    [years, setYears] = useState(5),
    [custom, setCustom] = useState(false),
    [seed, setSeed] = useState(g.seed),
    [sandboxYears, setSandboxYears] = useState(5),
    [settings, setSettings] = useState<Params>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, ask] = useState(false);
  const replace = g.office >= 0 && !g.ending;
  const length = custom ? sandboxYears : years;
  const challenge = challenges.find((c) => c.years === years)!;
  return (
    <form
      className="founding"
      onSubmit={async (e) => {
        e.preventDefault();
        if (replace && !confirm) {
          ask(true);
          return;
        }
        setBusy(true);
        setError("");
        try {
          await launch(
            {
              name,
              years: length,
              mode: custom ? "sandbox" : "ranked",
              settings,
            },
            seed,
          );
          close();
        } catch (err) {
          setError(
            archiveStatus === "failed"
              ? "Could not archive the previous company. Check local storage and retry."
              : String(err),
          );
          setBusy(false);
        }
      }}
    >
      <h2>Found your company</h2>
      <div className="companyFields">
        <label>
          Company name
          <input
            required
            maxLength={40}
            pattern=".*\S.*"
            type="text"
            placeholder="Valdoria Mutual"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div>
          <span>Game mode</span>
          <div className="boardSwitch">
            <button
              type="button"
              aria-pressed={!custom}
              onClick={() => setCustom(false)}
            >
              <ShieldCheck size={16} />
              Ranked
            </button>
            <button
              type="button"
              aria-pressed={custom}
              onClick={() => setCustom(true)}
            >
              <FlaskConical size={16} />
              Sandbox
            </button>
          </div>
        </div>
      </div>
      {!custom ? (
        <>
          <div className="mandates">
            {horizons.map((n, i) => (
              <button
                type="button"
                key={n}
                aria-pressed={years === n}
                onClick={() => setYears(n)}
              >
                <div>
                  <b>{n}</b> years{years === n && <CheckCircle2 size={17} />}
                </div>
                <Skyline level={i} />
                <strong>{challenges[i].title}</strong>
                <p>{challenges[i].brief}</p>
                <small>Seed {rankedSeed(n)}</small>
              </button>
            ))}
          </div>
          <div className="boardNote">
            <Trophy size={20} />
            <p>
              <b>Net profit target · {money(challenge.target)}</b>{" "}
              <Help label="ranked scoring">Scores below target count too. Underwriting profit excludes investments.</Help>
              <br />Earn premiums every year. Finish with active policies and positive cumulative underwriting profit.
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="boardNote">
            <FlaskConical size={20} />
            <p>
              Custom rules · Local history only · Enter rates from 0 to 1.
            </p>
          </div>
          <div className="boardPresets">
            <button
              type="button"
              className="secondary"
              onClick={() =>
                setSeed(crypto.getRandomValues(new Uint32Array(1))[0] || 1)
              }
            >
              Random seed
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setSeed(challenge.seed);
                setSandboxYears(years);
                setSettings({});
              }}
            >
              Practice {years}y challenge
            </button>
            {["Standard", ...Object.keys(extremes)].map((k) => (
              <button
                type="button"
                key={k}
                className="secondary"
                onClick={() => setSettings({ ...extremes[k] })}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="boardInputs">
            <label>
              World seed
              <input
                type="number"
                min={1}
                max={4294967295}
                required
                value={seed || ""}
                onChange={(e) => setSeed(+e.target.value)}
              />
            </label>
            <label>
              Years · 1–25
              <input
                type="number"
                min={1}
                max={25}
                required
                value={sandboxYears || ""}
                onChange={(e) => setSandboxYears(+e.target.value)}
              />
            </label>
            {sandboxFields.map((k, i) => {
              const { min, max, comment } = balance.values[k];
              return (
                <label key={k} title={comment}>
                  {fields[i]}
                  <input
                    type="number"
                    min={min}
                    max={max}
                    required
                    step={["products", "capacity"].includes(k) ? 1 : "any"}
                    value={
                      Number.isNaN(settings[k])
                        ? ""
                        : (settings[k] ?? defaults[k])
                    }
                    onChange={(e) =>
                      setSettings({ ...settings, [k]: e.target.valueAsNumber })
                    }
                  />
                </label>
              );
            })}
          </div>
        </>
      )}
      {replace && confirm && (
        <p className="amber" role="alert">
          This retires {g.campaign?.name} on day {g.day}. Its final state will
          remain in Company history. You cannot resume it.
        </p>
      )}
      {error && (
        <p className="bad" role="alert">
          {error}
        </p>
      )}
      <div className="boardActions">
        <p>
          {money(
            settings.cash !== undefined && custom
              ? settings.cash
              : defaults.cash,
          )}{" "}
          starting capital · {length} years
        </p>
        <button disabled={busy} className="primary">
          {busy
            ? "Saving…"
            : replace && confirm
              ? "Retire and continue"
              : "Choose headquarters"}
          <ArrowRight size={17} />
        </button>
      </div>
    </form>
  );
}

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
    "Open claims": g.queue.length + g.partnerQueue.length,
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
function Results({ history }: { history: boolean }) {
  const g = useGame();
  const [rows, setRows] = useState<Result[]>(),
    [years, setYears] = useState<number>(
      horizons.find((y) => y === g.campaign?.years) ?? 5,
    ),
    [version, setVersion] = useState(String(balance.version)),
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
      <h2>{history ? "Company history" : "Local leaderboards"}
        <Help label={history ? "company history" : "leaderboards"}>
          {history ? "Open a completed, failed or retired company on this device to inspect its final state."
            : "Ranked by cumulative net profit, grouped by duration and balance version."}
        </Help>
      </h2>
      {!history && (
        <div className="boardActions">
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
      {error ? (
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
export function CampaignCenter({
  initial,
  close,
}: {
  initial: string;
  close: () => void;
}) {
  const g = useGame(),
    [tab, setTab] = useState(initial);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const dismiss = !!g.campaign;
  return (
    <dialog
      ref={ref}
      className="companyHub"
      aria-label="Campaigns"
      onCancel={(e) => {
        e.preventDefault();
        if (dismiss) close();
      }}
    >
      <div className="companyNav">
        <img src="/shield.svg" alt="Premium" />
        {sections.map((key, i) => {
          const Icon = icons[i];
          return (
            <button
              key={key}
              aria-pressed={key === tab}
              onClick={() => setTab(key)}
            >
              <Icon size={16} />
              {key}
            </button>
          );
        })}
        {dismiss && (
          <button aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        )}
      </div>
      <div className="companyBody">
        {archiveStatus === "failed" && (
          <p className="bad">
            The final archive could not be saved. Free browser storage and{" "}
            <button onClick={retryArchive}>retry</button>.
          </p>
        )}
        <div hidden={tab !== sections[0]}>
          <SetupForm close={close} />
        </div>
        {tab !== sections[0] && (
          <Results key={tab} history={tab === sections[2]} />
        )}
      </div>
    </dialog>
  );
}
