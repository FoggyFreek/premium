import { Metrics } from "../../components/Metrics";
import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Trophy,
  FlaskConical,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";
import { Help } from "../../components/Help";
import { balance, defaults, type Params } from "../../engine/model";
import { initialProducts } from "../../engine/productLicences";
import {
  challenges,
  rankedCash,
  rankedSeed,
  extremes,
  horizons,
  sandboxFields,
} from "../../engine/campaign";
import { archiveStatus, launch, useGame } from "../../stores/game";
import { money } from "../../lib/format";
import { FounderRules, RankedGoal } from "./RankedGoal";
import { LessonPicker } from "../../components/LessonPicker";
import { translator } from "../../lib/i18n";
import { logos, type CompanyLogo } from "../../config/logos";
import { CompanyLogo as LogoPreview } from "../../components/CompanyLogo";
import { LogoPicker } from "./LogoPicker";

const tr = translator("company");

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
export function SetupForm({
  close,
  onLaunch,
}: {
  close: () => void;
  onLaunch: () => void;
}) {
  const g = useGame();
  const [name, setName] = useState(""),
    [logoOpen, setLogoOpen] = useState(false),
    [logo, setLogo] = useState<CompanyLogo>(logos[0]),
    [years, setYears] = useState<number>(horizons[0]),
    [mode, setMode] = useState<"ranked" | "sandbox" | "tutorial">("ranked"),
    [seed, setSeed] = useState(g.seed),
    [sandboxYears, setSandboxYears] = useState(5),
    [settings, setSettings] = useState<Params>({}),
    [productLicences, setProductLicences] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, ask] = useState(false);
  const custom = mode === "sandbox",
    tutorial = mode === "tutorial";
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
              logo: { id: logo.id, colors: logo.colors },
              years: length,
              mode: custom ? "sandbox" : "ranked",
              settings,
              productLicences: custom && productLicences,
            },
            seed,
          );
          onLaunch();
        } catch (err) {
          setError(
            archiveStatus === "failed"
              ? "Could not archive the previous company. Check local storage and retry."
              : err instanceof Error
                ? err.message
                : String(err),
          );
          setBusy(false);
        }
      }}
    >
      <h2>{tr("Found your company")}</h2>
      <div className="companyFields">
        {!tutorial && (
          <div className="companyIdentity">
            <button
              type="button"
              className="logoToggle"
              aria-label={tr("Company logo")}
              title={tr("Company logo")}
              aria-expanded={logoOpen}
              onClick={() => setLogoOpen(!logoOpen)}
            >
              <LogoPreview logo={logo} size={44} />
            </button>
            <label>
              {tr("Company name")}
              <input
                required
                maxLength={40}
                pattern=".*\S.*"
                onInvalid={(e) =>
                  e.currentTarget.setCustomValidity(tr("Enter a company name."))
                }
                onInput={(e) => e.currentTarget.setCustomValidity("")}
                type="text"
                placeholder={tr("Valdoria Mutual")}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          </div>
        )}
        <div>
          <span>{tr("Game mode")}</span>
          <div className="boardSwitch">
            <button
              type="button"
              aria-pressed={tutorial}
              onClick={() => setMode("tutorial")}
            >
              <GraduationCap size={16} />
              {tr("Tutorial")}
            </button>
            <button
              type="button"
              aria-pressed={mode === "ranked"}
              onClick={() => setMode("ranked")}
            >
              <ShieldCheck size={16} />
              {tr("Ranked")}
            </button>
            <button
              type="button"
              aria-pressed={custom}
              onClick={() => setMode("sandbox")}
            >
              <FlaskConical size={16} />
              {tr("Sandbox")}
            </button>
          </div>
        </div>
      </div>
      {tutorial && <LessonPicker close={close} />}
      {!tutorial && (
        <LogoPicker open={logoOpen} value={logo} onChange={setLogo} />
      )}
      {tutorial ? null : !custom ? (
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
                  <b>{n}</b> {tr("years")}
                  {years === n && <CheckCircle2 size={17} />}
                </div>
                <Skyline level={i} />
                <strong>{tr(challenges[i].title)}</strong>
                <p>
                  <RankedGoal years={n} />
                </p>
                <small>
                  {tr("Seed")} {rankedSeed(n)}
                </small>
              </button>
            ))}
          </div>
          <div className="boardNote">
            <Trophy size={20} />
            <p>
              <b>{tr("Ranked score = ethics + reputation")}</b>{" "}
              <Help label={tr("ranked scoring")}>
                {tr(
                  "Add your final ratings for up to 200 points. Net profit, including investments, breaks ties.",
                )}{" "}
                {tr(challenge.brief)}
              </Help>
              <br />
              {challenge.years === 3 ? (
                <FounderRules />
              ) : (
                tr(
                  "Earn premiums every year. Finish with active policies and positive cumulative underwriting profit.",
                )
              )}
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="boardNote">
            <FlaskConical size={20} />
            <p>
              {tr(
                "Custom rules · Local history only · Enter rates from 0 to 1.",
              )}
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
              {tr("Random seed")}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setSeed(challenge.seed);
                setSandboxYears(years);
                setSettings({ cash: rankedCash(years) });
                setProductLicences(true);
              }}
            >
              {tr("Practice {0}y challenge", years)}
            </button>
            {["Standard", ...Object.keys(extremes)].map((k) => (
              <button
                type="button"
                key={k}
                className="secondary"
                onClick={() => setSettings({ ...extremes[k] })}
              >
                {tr(k)}
              </button>
            ))}
          </div>
          <div className="licenceOption">
            <label>
              <input
                type="checkbox"
                checked={productLicences}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setProductLicences(checked);
                  if (checked && settings.products > initialProducts)
                    setSettings({ ...settings, products: initialProducts });
                }}
              />
              {tr("Apply ranked product licences")}
            </label>
            <Help label={tr("Product licence")}>
              {tr(
                "Start with two product slots. Leave this off to launch all eight products immediately.",
              )}
            </Help>
          </div>
          <div className="boardInputs">
            <label>
              {tr("World seed")}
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
              {tr("Years · 1–25")}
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
                <label key={k} title={tr(comment)}>
                  {tr(fields[i])}
                  <input
                    type="number"
                    min={min}
                    max={
                      productLicences && k === "products"
                        ? initialProducts
                        : max
                    }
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
      {!tutorial && replace && confirm && (
        <p className="amber" role="alert">
          {tr("This retires")} {g.campaign?.name} {tr("on day")} {g.day}
          {tr(
            ". Its final state will remain in Company history. You cannot resume it.",
          )}
        </p>
      )}
      {error && (
        <p className="bad" role="alert">
          {tr(error)}
          {error === "Reload the game to start a ranked company." && (
            <button
              type="button"
              className="secondary"
              onClick={() => location.reload()}
            >
              {tr("Reload game")}
            </button>
          )}
        </p>
      )}
      {!tutorial && (
        <div className="boardActions">
          <Metrics
            items={[
              [
                tr("Starting capital"),
                money(
                  custom ? (settings.cash ?? defaults.cash) : rankedCash(years),
                ),
              ],
              [tr("Years"), length],
            ]}
          />
          <button disabled={busy} className="primary">
            {tr(
              busy
                ? "Saving…"
                : replace && confirm
                  ? "Retire and continue"
                  : "Start game",
            )}
            <ArrowRight size={17} />
          </button>
        </div>
      )}
    </form>
  );
}
