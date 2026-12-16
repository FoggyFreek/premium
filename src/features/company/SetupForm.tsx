import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Trophy,
  FlaskConical,
  ShieldCheck,
} from "lucide-react";
import { Help } from "../../components/Help";
import { balance, defaults, type Params } from "../../engine/model";
import {
  challenges,
  rankedSeed,
  extremes,
  horizons,
  sandboxFields,
} from "../../engine/campaign";
import { archiveStatus, launch, useGame } from "../../stores/game";
import { money } from "../../lib/format";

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
export function SetupForm({ close }: { close: () => void }) {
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
