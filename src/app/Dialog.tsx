import { LessonPicker } from "../components/LessonPicker";
import { Metrics } from "../components/Metrics";
import { GameSettings } from "./GameSettings";
import { useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import {
  useGame,
  reviewInterview,
  reviewNetwork,
  dispatch,
  archiveStatus,
  retryArchive,
  visiting,
} from "../stores/game";
import { money, date, grouped, scoreMoney, goalPercent } from "../lib/format";
import { balance } from "../engine/model";
import { challenges, rankedScore } from "../config/challenges";
import { auditFine } from "../engine/audit";
import { NewsArchive } from "../features/news/NewsArchive";
import { Findings } from "../components/Findings";
import { Statement, type Section } from "../features/finance/Statement";
import { SolvencyBreakdown } from "../features/finance/SolvencyBreakdown";
import { result } from "../engine/campaign";
import { AnnualReports } from "../features/finance/AnnualReports";
import { CompanyTimeline } from "../features/company/CompanyTimeline";
import { Welcome } from "../features/company/Welcome";
import { ShareScore } from "../features/company/SharedScores";
import { loadPanel } from "./loadPanel";
import { Collection } from "../features/learning/Collection";
import {
  FinanceGuide,
  BankruptcyLesson,
  type OpenTopic,
} from "../features/learning/Guide";
import { finance, type FinanceDialog } from "../features/learning/lessons";
import type { Badge, Topic } from "../lib/achievements";
import { translator } from "../lib/i18n";

const tr = translator("app");

const FieldGuide = loadPanel(
  async () => (await import("../features/learning/FieldGuide")).FieldGuide,
);

function GuideDialog({ open, close }: { open: OpenTopic; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="fieldGuide"
      aria-label={tr("Field guide")}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <FieldGuide open={open} close={close} />
    </dialog>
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
  const challenge =
    finalScore?.mode === "ranked" && finalScore.version === balance.version
      ? challenges.find((c) => c.years === finalScore.years)
      : undefined;
  const points = finalScore?.eligible
    ? rankedScore(finalScore.ethics, finalScore.rep)
    : null;
  if (name === "Game settings")
    return <GameSettings show={show} close={close} />;
  if (name === "Field guide")
    return <GuideDialog open={openTopic} close={close} />;
  if (name === "Welcome to Valdoria")
    return <Welcome capital={g.cash} close={close} />;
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
            : ["Achievements", "Tutorial"].includes(name)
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
        ) : financeTopic && !visiting() ? (
          <FinanceGuide
            topic={financeTopic}
            replay={financeReplay === financeTopic}
            open={openTopic}
          />
        ) : (
          <h2>{tr(name)}</h2>
        )}
        {name === "Tutorial" && <LessonPicker close={close} />}
        {name === "Achievements" && (
          <Collection open={openTopic} initial={badge} />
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
                [tr("Active policies"), grouped(finalScore.policies)],
                !!challenge && [
                  tr("Cumulative COR"),
                  goalPercent(finalScore.cumulativeCOR, 100),
                ],
                !!challenge && [
                  tr("Market share"),
                  goalPercent(finalScore.marketShare, challenge.minShare),
                ],
                [tr("Ethics"), Math.round(g.ethics), g.ethics / 100],
                [tr("Reputation"), Math.round(g.rep), g.rep / 100],
                points !== null && [
                  tr("Ranked score"),
                  points + "/200",
                  points / 200,
                ],
              ]}
            />
            <h3>{finalScore.name}</h3>
            <p>
              {tr("Cumulative net profit")} ({tr("{0} years", g.p.years)}){" "}
              <strong>{scoreMoney(finalScore.profit)}</strong>
            </p>
            {!finalScore.eligible && <p>{tr(finalScore.reason)}</p>}
            {audit?.final && (
              <Metrics
                items={[
                  [tr("Final audit"), tr(audit.outcome)],
                  [tr("Insider access days"), audit.final.insiderDays],
                  [tr("Fine"), money(auditFine(audit))],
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
