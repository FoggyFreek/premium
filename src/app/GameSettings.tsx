import { useLayoutEffect, useRef } from "react";
import {
  Archive,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  GraduationCap,
  Plus,
  Settings,
  TriangleAlert,
  Trophy,
  X,
} from "lucide-react";
import { CompanyLogo } from "../components/CompanyLogo";
import { MessageSettings } from "../components/EventMessages";
import { LanguageSelect } from "../components/LanguageSelect";
import { totals } from "../engine/campaign";
import { cumulativeCombined } from "../engine/model";
import { marketShare, rankedChallenge } from "../config/challenges";
import { RankedRules } from "../features/company/RankedGoal";
import { Preferences } from "../features/learning/Guide";
import { StandingResponses } from "../features/news/Decisions";
import { milestones } from "../lib/achievements";
import { grouped, money, scoreMoney, goalPercent } from "../lib/format";
import { translator } from "../lib/i18n";
import { lessons } from "../lib/tutorial/lessons";
import { useCareer } from "../stores/career";
import { useTutorial } from "../stores/tutorial";
import {
  oldChallenge,
  storageWarning,
  telemetry,
  useGame,
} from "../stores/game";

const tr = translator("app");

function GameDetails() {
  const g = useGame();
  const { profit, underwriting } = totals(g);
  const ranked = g.campaign?.mode === "ranked";
  const challenge =
    ranked && !oldChallenge(g) ? rankedChallenge(g.p.years) : undefined;
  const { session } = useTutorial();
  function download() {
    const link = document.createElement("a");
    link.download = "premium-" + g.seed + ".json";
    link.href = URL.createObjectURL(
      new Blob([telemetry()], { type: "application/json" }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <details className="settingsCompany">
      <summary>
        <svg className="settingsSky" aria-hidden="true">
          <use href="#kit-night" />
        </svg>
        {g.campaign?.logo ? (
          <CompanyLogo logo={g.campaign.logo} size={40} />
        ) : (
          <img width="40" src="/shield.svg" alt="" />
        )}
        <span>
          <strong>
            {session ? tr(session.lesson.title) : g.campaign?.name}
          </strong>
          {session ? (
            tr("Tutorial")
          ) : (
            <>
              {tr(oldChallenge(g) ? "Unranked" : ranked ? "Ranked" : "Sandbox")}{" "}
              {g.p.years === 1
                ? tr("1 year")
                : tr("{0} years", grouped(g.p.years))}
            </>
          )}
        </span>
        <span className="settingsDetailsLabel">
          {tr("Game details")} <ChevronDown size={16} />
        </span>
      </summary>
      <div className="settingsColumns">
        <section>
          <h3>{tr("Company results")}</h3>
          <dl>
            <dt>{tr("Cumulative net profit")}</dt>
            <dd>{scoreMoney(profit)}</dd>
            <dt>{tr("Underwriting profit")}</dt>
            <dd>{scoreMoney(underwriting)}</dd>
            <dt>{tr("Active policies")}</dt>
            <dd>{grouped(g.policies)}</dd>
            {challenge && (
              <>
                <dt>{tr("Cumulative COR")}</dt>
                <dd>{goalPercent(cumulativeCombined(g), 100)}</dd>
                <dt>{tr("Market share")}</dt>
                <dd>
                  {goalPercent(
                    marketShare(g.policies, g.p.population),
                    challenge.minShare,
                  )}
                </dd>
              </>
            )}
          </dl>
          {challenge && (
            <p>
              {g.reports.some((r) => r.premium <= 0) ? (
                tr("Unranked · A year ended without earned premiums.")
              ) : (
                <RankedRules years={challenge.years} />
              )}
            </p>
          )}
        </section>
        <section>
          <h3>{tr("Game data")}</h3>
          <dl>
            <dt>{tr("Seed")}</dt>
            <dd>{g.seed}</dd>
            <dt>{tr("Balance version")}</dt>
            <dd>{g.balanceVersion}</dd>
          </dl>
          <button className="secondary" onClick={download}>
            <Download size={17} /> {tr("Export playtest telemetry")}
          </button>
          {import.meta.env?.DEV && !ranked && (
            <p>{tr("Ctrl + Shift + B opens balance controls.")}</p>
          )}
        </section>
      </div>
    </details>
  );
}

function SettingsLinks({ show }: { show: (name: string) => void }) {
  const g = useGame();
  const { earned } = useCareer();
  const { done } = useTutorial();
  return (
    <section className="settingsLinks">
      <h3>{tr("Quick access")}</h3>
      {(
        [
          ["Tutorial", GraduationCap, `${done.length}/${lessons.length}`],
          ["Field guide", BookOpen],
          [
            "Achievements",
            Award,
            `${milestones.filter((id) => earned[id]).length}/${milestones.length}`,
          ],
          [
            "Leaderboards",
            Trophy,
            tr("{0} net", money(totals(g).profit, true)),
          ],
          ["Company history", Archive],
        ] as const
      ).map(([name, Icon, detail]) => (
        <button
          key={name}
          aria-label={tr(name)}
          aria-description={detail}
          onClick={() => show(name)}
        >
          <Icon size={19} />
          <span>{tr(name)}</span>
          {detail && <em>{detail}</em>}
          <ChevronRight size={17} />
        </button>
      ))}
      <button className="settingsNew" onClick={() => show("New company")}>
        <Plus size={18} />
        {tr("New company")}
      </button>
    </section>
  );
}

export function GameSettings({
  show,
  close,
}: {
  show: (name: string) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="gameSettings"
      ref={ref}
      aria-labelledby="settingsTitle"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="settingsHeading">
        <h2 id="settingsTitle">
          <Settings size={22} /> {tr("Game settings")}
        </h2>
        {storageWarning ? (
          <p role="alert" className="bad">
            <TriangleAlert size={16} /> {tr(storageWarning)}
          </p>
        ) : (
          <p>
            <CheckCircle2 size={16} /> {tr("Autosaved in this browser.")}
          </p>
        )}
        <button aria-label={tr("Close")} onClick={close}>
          <X size={20} />
        </button>
      </div>
      <div className="settingsBody">
        <GameDetails />
        <div className="settingsColumns">
          <section className="settingsPreferences">
            <h3>{tr("Preferences")}</h3>
            <LanguageSelect showLabel />
            <Preferences compact />
            <h3>{tr("Messages & decisions")}</h3>
            <MessageSettings />
            <StandingResponses />
          </section>
          <SettingsLinks show={show} />
        </div>
      </div>
    </dialog>
  );
}
