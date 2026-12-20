import { LanguageSelect } from "../components/LanguageSelect";
import { MessageSettings } from "../components/EventMessages";
import { useState } from "react";
import { X } from "lucide-react";
import {
  useGame,
  minutesPerYear,
  reviewInterview,
  dispatch,
  archiveStatus,
  retryArchive,
  telemetry,
  storageWarning,
} from "../stores/game";
import { money, date, scoreMoney, grouped } from "../lib/format";
import { balance } from "../engine/model";
import { NewsArchive } from "../features/news/NewsArchive";
import { Findings } from "../components/Findings";
import { StandingResponses } from "../features/news/Decisions";
import { Statement, type Section } from "../features/finance/Statement";
import { SolvencyBreakdown } from "../features/finance/SolvencyBreakdown";
import { sections } from "../features/company/sections";
import { totals, result } from "../engine/campaign";
import { AnnualReports } from "../features/finance/AnnualReports";
import { CompanyTimeline } from "../features/company/CompanyTimeline";
import { ShareScore } from "../features/company/SharedScores";
import { Collection } from "../features/learning/Collection";
import {
  GuideIndex,
  Preferences,
  FinanceGuide,
  BankruptcyLesson,
  type OpenTopic,
} from "../features/learning/Guide";
import { finance, type FinanceDialog } from "../features/learning/lessons";
import type { Badge, Topic } from "../lib/achievements";
import { translator } from "../lib/i18n";

const tr = translator("app");

export function Dialog({
  show,
  close,
  name,
  focus,
  openTopic,
  badge,
  financeReplay,
}: {
  show: (name: string) => void;
  close: () => void;
  name: string;
  focus?: Section;
  openTopic: OpenTopic;
  badge?: Badge;
  financeReplay: Topic | null;
}) {
  const g = useGame(),
    audit = g.audit.reports.at(-1),
    [search, filter] = useState("");
  const financeTopic = finance[name as FinanceDialog];
  const finalScore = name === g.ending && g.campaign ? result(g) : undefined;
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
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-label={tr(name)}
        className={
          "dialog" +
          (name === "Annual reports" ||
          name === "Financial statement" ||
          name === "Company timeline"
            ? " annualDialog"
            : name === "Achievements" || name === "Field guide"
              ? " kitDialog"
              : name === "News archive"
                ? " newsArchive"
                : "")
        }
      >
        <button
          className="close"
          aria-label={tr("Close")}
          autoFocus={name === "Solvency breakdown" || name === "News archive"}
          onClick={close}
        >
          <X />
        </button>
        {name === "News archive" ? (
          <NewsArchive
            game={g}
            onInterview={(id) => {
              close();
              reviewInterview(id);
            }}
          />
        ) : financeTopic ? (
          <FinanceGuide
            topic={financeTopic}
            replay={financeReplay === financeTopic}
            open={openTopic}
          />
        ) : (
          <h2>{tr(name)}</h2>
        )}
        {name === "Achievements" && (
          <Collection open={openTopic} initial={badge} />
        )}
        {name === "Game settings" && (
          <>
            <p>{tr(storageWarning || "Autosaved in this browser.")}</p>
            <LanguageSelect />
            <MessageSettings />
            <Preferences show={show} />
            <p>
              {tr("Seed")} {g.seed} {tr("· Balance")} {tr(g.balanceVersion)}
            </p>
            <button className="secondary" onClick={download}>
              {tr("Export playtest telemetry")}
            </button>
            <StandingResponses />
            <h3>{g.campaign?.name}</h3>
            <p>
              {tr(g.campaign?.mode)} · {g.p.years} {tr("years ·")}{" "}
              {scoreMoney(totals(g).profit)} {tr("cumulative net profit")}
            </p>
            {g.campaign?.mode === "ranked" && (
              <p>
                {scoreMoney(totals(g).underwriting)}{" "}
                {tr("underwriting profit ·")} {grouped(g.policies)}{" "}
                {tr("active policies.")}{" "}
                {tr(
                  g.reports.some((r) => r.premium <= 0)
                    ? "Unranked · A year ended without earned premiums."
                    : "Earn premiums each year and finish with active policies and positive underwriting profit to rank.",
                )}
              </p>
            )}
            <div className="endingActions">
              {sections.map((key, i) => (
                <button
                  key={key}
                  className={i ? "secondary" : "primary"}
                  onClick={() => show(key)}
                >
                  {tr(key)}
                </button>
              ))}
            </div>
            {import.meta.env?.DEV && g.campaign?.mode === "sandbox" && (
              <p>{tr("Ctrl + Shift + B opens balance controls.")}</p>
            )}
          </>
        )}
        {name === "Field guide" && (
          <div className="kitGuideContent">
            <GuideIndex open={openTopic} />
            <details className="gameNotes">
              <summary>{tr("Found your company")}</summary>
              <p>
                {tr(
                  "Compare the four cities, then open an office. Your clock starts at 1×. Use Space to pause. Each year lasts",
                )}{" "}
                {minutesPerYear(g)} {tr("minutes.")}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Decisions")}</summary>
              <p>
                {tr(
                  "Open routine requests beside Live news. If time runs out, the default response applies. Emergencies pause the clock for a response in The Daily Paper. Muted emergencies automatically use “Offer advice”. In Game settings you can unmute messages or cancel a repeating choice.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Quarterly results")}</summary>
              <p>
                {tr(
                  "Check Claims & fraud or R&D for the last eight quarters. Review losses avoided, claims service and projected sales. Above 50, reputation fades each month and good service earns less credit. False flags, slow payments and long waits still hurt in full.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Write policies")}</summary>
              <p>
                {tr(
                  "Launch cover in Products & pricing. Hire claims handlers in Workforce before the queue grows. Study trends in the data room and add locks, trackers or exclusions when claims rise. Analysts flag unusual patterns and unlock map layers.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Develop your systems")}</summary>
              <p>
                {tr(
                  "You start with basic policy, fraud, office and data systems. Hire developers and queue projects in R&D. Drag to reorder waiting work. Each project is paid for when it starts. Failed checks add rework. Maintenance sprints target debt in one system. Projects make teams faster, catch more fraud and open data room features. Neglected systems build up technical debt, which leads to disruptions and data breaches.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Protect your capital")}</summary>
              <p>
                {tr(
                  "Combined ratio = (incurred claims + costs) / earned premium. Below 100% is an underwriting profit. Keep solvency at or above",
                )}{" "}
                {g.p.solvency}
                {tr(
                  "% to stay in business. Click Solvency in the top bar to see how investments and open claims affect required capital.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Respond in time")}</summary>
              <p>
                {tr(
                  "The clock continues while decisions are open. Default choices apply when deadlines expire. A run lasts",
                )}{" "}
                {g.p.years}{" "}
                {tr("years unless your company fails or is taken over.")}
              </p>
            </details>
          </div>
        )}
        {name === "Financial statement" && <Statement focus={focus} />}
        {name === "Solvency breakdown" && <SolvencyBreakdown game={g} />}
        {name === "Annual reports" && <AnnualReports game={g} />}
        {name === "Company timeline" && <CompanyTimeline game={g} />}
        {name === "Balance controls" && import.meta.env.DEV && (
          <>
            <p>
              {tr(
                "Changes apply to this company. Opening and population values apply during setup.",
              )}
            </p>
            <input
              placeholder={tr("Filter parameters")}
              onChange={(e) => filter(e.target.value)}
            />
            {Object.entries(balance.values)
              .filter(([k, v]) =>
                (k + " " + tr(v.comment))
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )
              .map(([k, v]) => (
                <label key={k}>
                  <div>
                    {tr(k)}
                    <p>
                      {tr(v.comment)} ({v.min} – {v.max})
                    </p>
                  </div>
                  <input
                    type="number"
                    key={k}
                    min={v.min}
                    max={v.max}
                    step="any"
                    disabled={k === "years"}
                    defaultValue={g.p[k]}
                    onBlur={(e) => {
                      dispatch({
                        kind: "tune",
                        key: k,
                        value: +e.target.value,
                      });
                      e.target.value = String(g.p[k]);
                    }}
                  />
                </label>
              ))}
          </>
        )}
        {finalScore && (
          <>
            <BankruptcyLesson show={show} />
            {audit?.outcome === "Licence revoked" && (
              <>
                <p>
                  {tr(
                    "A second audit found new violations after your warning.",
                  )}
                </p>
                <Findings report={audit} />
              </>
            )}
            <p>
              {tr("Your run ended on")} {date(Math.max(0, g.day - 1))}
              {tr(". Capital")} {money(g.reports.at(-1)?.capital ?? 0)}{" "}
              {tr("· Reputation")} {Math.round(g.rep)} {tr("· Ethics")}{" "}
              {Math.round(g.ethics)}.
            </p>
            <h3>
              {finalScore.name} · {scoreMoney(finalScore.profit)}
            </h3>
            <p>
              {tr("Cumulative net profit ·")} {g.p.years} {tr("years ·")}{" "}
              {tr(finalScore.eligible ? "Ranked" : finalScore.reason)}
            </p>
            {audit?.final && (
              <p>
                {tr("Final audit ·")} {tr(audit.outcome)}{" "}
                {tr("· Insider access on")} {audit.final.insiderDays}{" "}
                {tr("days · Fine")} {money(audit.final.fine)}
              </p>
            )}
            <p role="status">
              {tr(
                archiveStatus === "saved"
                  ? "Saved to local company history"
                  : archiveStatus === "failed"
                    ? "Could not archive this company"
                    : "Archiving final state·",
              )}
            </p>
            {archiveStatus === "failed" && (
              <button className="secondary" onClick={retryArchive}>
                {tr("Retry archive")}
              </button>
            )}
            {finalScore.eligible && <ShareScore row={finalScore} />}
            <div className="endingActions">
              <button
                className="secondary"
                onClick={() => show("Company timeline")}
              >
                {tr("Company timeline")}
              </button>
              <button
                className="secondary"
                onClick={() => show("Leaderboards")}
              >
                {tr("Leaderboards")}
              </button>
              <button className="primary" onClick={close}>
                {tr("Review company")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
