import { Metrics } from "../components/Metrics";
import { LanguageSelect } from "../components/LanguageSelect";
import { MessageSettings } from "../components/EventMessages";
import { useState } from "react";
import { Award, BookOpen, ChevronRight, Trophy, X } from "lucide-react";
import {
  useGame,
  minutesPerYear,
  reviewInterview,
  reviewNetwork,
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
import { useCareer } from "../stores/career";
import { milestones, type Badge, type Topic } from "../lib/achievements";
import { translator } from "../lib/i18n";

const tr = translator("app");

function SettingsLinks({ show }: { show: (name: string) => void }) {
  const g = useGame();
  const { earned } = useCareer();
  return (
    <div className="settingsLinks">
      {(
        [
          [
            "Leaderboards",
            Trophy,
            <em>
              {g.campaign?.years}
              {tr("y ·")} {money(totals(g).profit, true)} {tr("net")}
            </em>,
          ],
          [
            "Achievements",
            Award,
            <em>
              {milestones.filter((id) => earned[id]).length}/{milestones.length}
            </em>,
          ],
          ["Field guide", BookOpen],
        ] as const
      ).map(([name, Icon, detail]) => (
        <button key={name} aria-label={tr(name)} onClick={() => show(name)}>
          <Icon size={18} />
          <span>{tr(name)}</span>
          {detail}
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  );
}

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
          <h2>
            {tr(name)}
            {name === "Field guide" && (
              <small className="kitVersion">
                {tr("Balance version")} {g.balanceVersion}
              </small>
            )}
          </h2>
        )}
        {name === "Achievements" && (
          <Collection open={openTopic} initial={badge} />
        )}
        {name === "Game settings" && (
          <>
            <SettingsLinks show={show} />
            <p>{tr(storageWarning || "Autosaved in this browser.")}</p>
            <LanguageSelect />
            <MessageSettings />
            <Preferences />
            <Metrics
              items={[
                [tr("Seed"), g.seed],
                [tr("Balance version"), g.balanceVersion],
                [tr("Game mode"), tr(g.campaign?.mode)],
                [tr("Years"), g.p.years],
              ]}
            />
            <button className="secondary" onClick={download}>
              {tr("Export playtest telemetry")}
            </button>
            <StandingResponses />
            <h3>{g.campaign?.name}</h3>
            <Metrics
              items={[
                [tr("Cumulative net profit"), scoreMoney(totals(g).profit)],
                [tr("Underwriting profit"), scoreMoney(totals(g).underwriting)],
                [tr("Active policies"), grouped(g.policies)],
              ]}
            />
            {g.campaign?.mode === "ranked" && (
              <p>
                {tr(
                  g.reports.some((r) => r.premium <= 0)
                    ? "Unranked · A year ended without earned premiums."
                    : "Earn premiums each year and finish with active policies and positive underwriting profit to rank.",
                )}
              </p>
            )}
            <div className="endingActions">
              {sections
                .filter((key) => key !== "Leaderboards")
                .map((key, i) => (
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
              <summary>{tr("Reputation and new customers")}</summary>
              <p>
                {tr(
                  "When your price is close to the rival average, a reputation above 50 helps you win direct sales and renewals. Below 50 it costs you customers. This effect fades as the price gap grows and disappears at 15% in either direction.",
                )}
              </p>
              <p>
                {tr(
                  "Market awareness gives reputation an extra role. Uninsured households who start comparing because of your campaign are more likely to apply to you above 50 and less likely below 50. At 50 the extra effect is neutral. Check local access first, since rivals can win those shoppers too.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Choose a campaign")}</summary>
              <p>
                {tr(
                  "In Campaigns → Catalogue, choose Your First Policy to bring more people into the market quickly. Discover the Value of Insurance gives a stronger, longer boost to sales. Compare potential extra premium with the claims and expenses you expect.",
                )}
              </p>
              <p>
                {tr(
                  "For prevention, target a peril that drives your losses. The forecast deducts campaign costs from estimated claim savings on today’s policies. Check History for actual spending and observed losses. In Country → Weather you can also schedule a three-day public alert.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Found your company")}</summary>
              <p>
                {tr(
                  "Compare the four gold capitals. Opening your HQ starts the clock at 1×. Press Space to pause. Each year takes {0} minutes at that speed. Your term is {1} years unless the company fails or is taken over.",
                  grouped(minutesPerYear(g)),
                  grouped(g.p.years),
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Build a regional office")}</summary>
              <p>
                {tr(
                  "Compare provinces in Investments → Office network. For new direct quotes, access outside your home province rises from 35% to 70% with a sales office and to 100% with a regional branch. Renewals and partner sales keep their reach.",
                )}
              </p>
              <p>
                {tr(
                  "Select a location in Country and open Actions → Regional office. Construction takes 60 days for a sales office and another 120 for an upgrade. You need cash and enough cumulative underwriting profit. With products on sale, check payback and claims workload before ordering.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Price and renew policies")}</summary>
              <p>
                {tr(
                  "In Products & pricing, compare projected demand with the loss ratio. A low price can trigger a price war as your market share grows. Check Performance & loyalty for actual results. New prices and cover apply to new quotes and renewals. Pending applications keep their original terms.",
                )}
              </p>
              <p>
                {tr(
                  "Use the renewal reminder to review replacement costs. Rivals and partner tariffs follow inflation and market cycles. Check your own rates each January. In Country → History → Economy, compare prices, wages, demand and the bank rate.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Review applications and complaints")}</summary>
              <p>
                {tr(
                  "Review sends matching applications to your desk for seven days unless a Decline rule takes priority. An underwriter can check conditions automatically. Overflow joins the weekly batch. Without an underwriter, flagged requests that would otherwise pass go to that batch from 5,000 policies.",
                )}
              </p>
              <p>
                {tr(
                  "Staff Customer service to help retain customers and prevent complaints. In Compliance, compare complaint causes with audit findings. Complaints from the past year increase audit risk. Fresh violations after a warning can cost you your licence.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>
                {tr("Handle liability and negotiate with LexAid")}
              </summary>
              <p>
                {tr(
                  "Claims checks cover first. Jurists then assess liability. In Workforce → Legal handling, compare the cost of outsourcing with hiring. Hybrid sends excess work to outside jurists. In-house keeps it in the queue, where delays can hurt reputation.",
                )}
              </p>
              <p>
                {tr(
                  "Build Ticket system and then Legal advice desk. Spare jurist capacity can attract more direct liability customers. Keep LexAid claims and have the desk and a jurist in place 90 days before renewal. Check the shared case discount if your team can cover the work. Enter the offered cut under Distribution before you sign.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Investigate claims and disputed bills")}</summary>
              <p>
                {tr(
                  "In an interview, compare the incident, the customer’s story and independent records. A receipt proves value. Check that the damage belongs to this customer. Save a turn for any proof the policy requires.",
                )}
              </p>
              <p>
                {tr(
                  "Check quantities, prices and duplicate job numbers before spending a turn on an itemised bill. Use a survey to distinguish old damage from new damage. You can decline an excluded loss without accusing the customer of fraud.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Develop your systems")}</summary>
              <p>
                {tr(
                  "Hire developers and drag waiting projects into priority order. You pay when work starts. A failed test adds rework. Between projects, routine maintenance targets the system with the most debt for up to 14 days. Choose a Maintenance sprint to focus on one system yourself.",
                )}
              </p>
              <p>
                {tr(
                  "After researching instant settlement, set STP limits by product in Claims & fraud. Check the last 90 days in Workforce before reducing staff. Existing queues and legal reviews still need people.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Quarterly results")}</summary>
              <p>
                {tr(
                  "Review the last eight quarters in Claims & fraud for claims handling and projected sales, and in Campaigns for prevention savings. Above 50, reputation fades each month and good service earns less credit. False flags, slow payments and long waits still hurt in full.",
                )}
              </p>
            </details>
            <details className="gameNotes">
              <summary>{tr("Invest and protect your capital")}</summary>
              <p>
                {tr(
                  "A combined ratio below 100% means you earned an underwriting profit. Open Solvency to see how claims and investments affect required capital. Keep solvency at or above {0}% to avoid bankruptcy.",
                  grouped(g.p.solvency),
                )}
              </p>
              <p>
                {tr(
                  "In Market Pulse → Sector outlook, check the bank rate and sector news. A rate rise can lower the value of existing bonds and increase borrowing costs on shorts. In Ranked, place orders on the same day before the 90-day trading lock.",
                )}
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
          </div>
        )}
        {name === "Financial statement" && <Statement focus={focus} />}
        {name === "Solvency breakdown" && <SolvencyBreakdown game={g} />}
        {name === "Annual reports" && (
          <AnnualReports
            game={g}
            reviewOffices={() => {
              close();
              reviewNetwork();
            }}
          />
        )}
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
            <Metrics
              items={[
                [tr("End date"), date(Math.max(0, g.day - 1))],
                [tr("Capital"), money(g.reports.at(-1)?.capital ?? 0)],
                [tr("Reputation"), Math.round(g.rep), g.rep / 100],
                [tr("Ethics"), Math.round(g.ethics), g.ethics / 100],
              ]}
            />
            <h3>
              {finalScore.name} · {scoreMoney(finalScore.profit)}
            </h3>
            <p>
              {tr("Cumulative net profit ·")} {g.p.years} {tr("years ·")}{" "}
              {tr(finalScore.eligible ? "Ranked" : finalScore.reason)}
            </p>
            {audit?.final && (
              <Metrics
                items={[
                  [tr("Final audit"), tr(audit.outcome)],
                  [tr("Insider access days"), audit.final.insiderDays],
                  [tr("Fine"), money(audit.final.fine)],
                ]}
              />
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
