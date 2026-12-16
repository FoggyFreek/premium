import { useState } from "react";
import { ChartColumn, ShieldCheck, Wallet, Landmark } from "lucide-react";
import { ReportCover, CombinedRatio } from "./ReportCover";
import { world, type Game } from "../../engine/model";
import { report } from "../../engine/tick";
import { money, pct } from "../../lib/format";

export function AnnualReports({ game }: { game: Game }) {
  const [selected, select] = useState<number>();
  const reports = game.ending ? game.reports : [...game.reports, report(game)];
  const last = reports.length - 1;
  const index = selected ?? Math.max(0, game.reports.length - 1);
  const y = reports[index];
  if (!y) return <p>No annual reports available.</p>;
  const live = index === last && !game.ending;
  const partial = live || (y.ending && game.day % 365 !== 0);
  const prior = !partial && reports[index - 1];
  const change = prior ? y.profit - prior.profit : 0;
  const ratio = y.premium ? y.combined : null;
  const flows = [
    ["Earned premium", y.premium],
    [y.paid == null ? "Claims paid (legacy)" : "Claims incurred", -y.claims],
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
        label={y.profit < 0 ? "Net loss" : "Net profit"}
        result={y.profit}
        note={
          <>
            {prior && (
              <p>
                <b className={change < 0 ? "bad" : "good"}>
                  {change > 0 ? "+" : ""}
                  {money(change)}
                </b>{" "}
                vs {2024 + prior.year}
              </p>
            )}
            {live && <p>Annual report due 31 Dec {2024 + y.year}</p>}
            {y.ending && <p className="amber">{y.ending}</p>}
          </>
        }
      >
        <div>
          <Wallet />
          Cash<strong>{money(y.cash)}</strong>
        </div>
        <CombinedRatio ratio={ratio} />
        <div>
          <Landmark />
          Capital<strong>{money(y.capital)}</strong>
        </div>
      </ReportCover>
      <div className="annualDetails">
        <div>
          <h3>
            <ChartColumn />
            Earnings breakdown
          </h3>
          {flows.map(([label, value]) => (
            <div key={label} className="annualFlow">
              <div className="annualRow">
                {label}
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
          {y.paid != null && (
            <div className="annualRow annualPaid">
              Claims paid<b>{money(y.paid)}</b>
            </div>
          )}
        </div>
        <div>
          <h3>
            <ShieldCheck />
            Company health
          </h3>
          <div className="annualRow">
            Solvency
            <b
              className={
                y.solvency < game.p.solvency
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
            Reputation<b>{+y.reputation.toFixed(1)} / 100</b>
          </div>
          <div className="annualRow">
            Market share<b>{pct(y.share)}</b>
          </div>
          <div className="annualRow">
            Fraud rate<b>{pct(y.fraud)}</b>
          </div>
          <div className="annualRow">
            Complaints<b>{y.complaints}</b>
          </div>
          <div className="annualRow">
            Regulator
            <b className={y.step ? "amber" : "good"}>{world.steps[y.step]}</b>
          </div>
        </div>
      </div>
    </div>
  );
}
