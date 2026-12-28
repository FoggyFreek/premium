import { useState } from "react";
import { ChartColumn, ShieldCheck, Wallet, Landmark } from "lucide-react";
import { ReportCover, CombinedRatio } from "./ReportCover";
import { Inflation } from "../../components/Inflation";
import { EconomicReview } from "./EconomicReview";
import { world, type Game } from "../../engine/model";
import { officePreview } from "../../engine/offices";
import { report } from "../../engine/tick";
import { money, pct, grouped } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("finance");

export function AnnualReports({
  game,
  reviewOffices,
}: {
  game: Game;
  reviewOffices?: () => void;
}) {
  const [selected, select] = useState<number>();
  const reports = game.ending ? game.reports : [...game.reports, report(game)];
  const last = reports.length - 1;
  const index = selected ?? Math.max(0, game.reports.length - 1);
  const y = reports[index];
  if (!y) return <p>{tr("No annual reports available.")}</p>;
  const live = index === last && !game.ending;
  const reviewing = !game.ending && (live || index === game.reports.length - 1);
  const renewalPeriod = reviewing ? game.period : y.year - 1;
  const canExpand =
    reviewing &&
    game.offices.some((_, area) => officePreview(game, area)?.canBuild);
  const partial = live || (y.ending && game.day % 365 !== 0);
  const prior = !partial && reports[index - 1];
  const change = prior ? y.profit - prior.profit : 0;
  const ratio = y.premium ? y.combined : null;
  const flows = [
    ["Earned premium", y.premium],
    ["Claims incurred", -y.claims],
    ["Operating costs", -y.costs],
    ["Investment result", y.investments],
  ] as const;
  const max = Math.max(1, ...flows.map(([, value]) => Math.abs(value)));
  return (
    <div className="annual">
      <ReportCover
        periods={reports.map(
          (r, i) =>
            String(2024 + r.year) +
            (i === last && !game.ending ? " · Year to date" : ""),
        )}
        index={index}
        select={select}
        period={
          String(2024 + y.year) +
          " · " +
          (live ? "Year to date" : partial ? "Final period" : "Full year")
        }
        label={tr(y.profit < 0 ? "Net loss" : "Net profit")}
        result={y.profit}
        note={
          <>
            {prior && (
              <p>
                <b className={change < 0 ? "bad" : "good"}>
                  {change > 0 ? "+" : ""}
                  {money(change)}
                </b>{" "}
                {tr("vs")} {2024 + prior.year}
              </p>
            )}
            {live && (
              <p>
                {tr("Annual report due 31 Dec")} {2024 + y.year}
              </p>
            )}
            {y.ending && <p className="amber">{tr(y.ending)}</p>}
          </>
        }
      >
        <div>
          <Wallet />
          {tr("Cash")}
          <strong>{money(y.cash)}</strong>
        </div>
        <CombinedRatio ratio={ratio} />
        <div>
          <Landmark />
          {tr("Capital")}
          <strong>{money(y.capital)}</strong>
        </div>
      </ReportCover>
      <Inflation seed={game.seed} period={renewalPeriod} compact>
        {renewalPeriod > 0 && (
          <EconomicReview seed={game.seed} period={renewalPeriod} />
        )}
      </Inflation>
      {canExpand && reviewOffices && (
        <div className="annualExpansion">
          <strong>
            {tr("Your underwriting profit can fund an office expansion.")}
          </strong>
          <button className="secondary" onClick={reviewOffices}>
            {tr("Compare locations")}
          </button>
        </div>
      )}
      <div className="annualDetails">
        <div>
          <h3>
            <ChartColumn />
            {tr("Earnings breakdown")}
          </h3>
          {flows.map(([label, value]) => (
            <div key={label} className="annualFlow">
              <div className="annualRow">
                {tr(label)}
                <b>
                  {value > 0 ? "+" : ""}
                  {money(value || 0)}
                </b>
              </div>
              <div className="annualTrack">
                <div
                  style={{
                    width: (Math.abs(value) / max) * 100 + "%",
                    background: value < 0 ? "var(--red)" : "var(--teal)",
                  }}
                />
              </div>
            </div>
          ))}
          <div className="annualRow annualPaid">
            {tr("Claims paid")}
            <b>{money(y.paid)}</b>
          </div>
        </div>
        <div>
          <h3>
            <ShieldCheck />
            {tr("Company health")}
          </h3>
          <div className="annualRow">
            {tr("Solvency")}
            <b
              className={
                y.solvency <= game.p.solvency
                  ? "bad"
                  : y.solvency < game.p.warning
                    ? "amber"
                    : "good"
              }
            >
              {pct(y.solvency)}
            </b>
          </div>
          <div className="annualRow">
            {tr("Reputation")}
            <b>{grouped(+y.reputation.toFixed(1))} / 100</b>
          </div>
          <div className="annualRow">
            {tr("Market share")}
            <b>{pct(y.share)}</b>
          </div>
          <div className="annualRow">
            {tr("Fraud rate")}
            <b>{pct(y.fraud)}</b>
          </div>
          <div className="annualRow">
            {tr("Complaints")}
            <b>{y.complaints}</b>
          </div>
          <div className="annualRow">
            {tr("Regulator")}
            <b className={y.step ? "amber" : "good"}>
              {tr(world.steps[y.step])}
            </b>
          </div>
        </div>
      </div>
    </div>
  );
}
