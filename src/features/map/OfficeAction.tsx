import { useState } from "react";
import { ArrowUpRight, Check, Clock3 } from "lucide-react";
import { Help } from "../../components/Help";
import { type Game, world } from "../../engine/model";
import {
  access,
  constructionDays,
  officeLevel,
  officeNames,
  officePreview,
  officeRent,
} from "../../engine/offices";
import { branchOutlook } from "../../engine/review";
import { date, decimal, money, pct, rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { Screen } from "../../lib/screens";
import { dispatch, go, reviewNetwork } from "../../stores/game";

const tr = translator("map");
export function OfficeAction({ g, area }: { g: Game; area: number }) {
  const [confirm, setConfirm] = useState(false);
  const level = officeLevel(g, area);
  const { opens } = g.offices[area];
  const plan = officePreview(g, area);
  const build = plan?.inTime ? plan : undefined;
  const rent = officeRent(g, area);
  const funding = build?.shortfall ? tr("Profit gap") : tr("Profit target");
  return (
    <>
      <div className="officeLocation">
        <strong>{world.cities[area].name}</strong>
        <span>{tr(officeNames[level])}</span>
      </div>
      <dl className="officeCosts">
        <div>
          <dt>
            {tr("Market access")}
            <Help label={tr("Market access")}>
              {tr(
                "Access applies to new direct sales across the province. Renewals and partners keep their reach.",
              )}
            </Help>
          </dt>
          <dd>
            {rounded(100 * access[level])}%
            {opens || build ? (
              <b> → {rounded(100 * access[level + 1])}%</b>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>{tr("Annual rent")}</dt>
          <dd>
            {money(rent)}
            {build && <b> → {money(rent + build.extraRent)}</b>}
          </dd>
        </div>
        {build && (
          <>
            <div>
              <dt>
                {tr("Build cost")}
                <span className="officeDuration">
                  <Clock3 size={13} />
                  {tr("{0} days", build.days)}
                </span>
              </dt>
              <dd>{money(build.price)}</dd>
            </div>
            {g.cash < build.price && (
              <div>
                <dt>{tr("Cash shortfall")}</dt>
                <dd className="bad">
                  {money(Math.ceil(build.price - g.cash))}
                </dd>
              </div>
            )}
            <div>
              <dt>
                {funding}
                <Help label={funding}>
                  {tr(
                    "Underwriting profit to date is {0}. Both profit and cash must cover construction. Investment gains do not count.",
                    money(Math.floor(build.profit)),
                  )}
                </Help>
              </dt>
              {build.shortfall > 0 ? (
                <dd className="officeGap">
                  {money(Math.ceil(build.shortfall))}
                </dd>
              ) : (
                <dd className="good">
                  <Check size={15} /> {tr("Reached")}
                </dd>
              )}
            </div>
          </>
        )}
      </dl>
      {opens > 0 && (
        <>
          <div className="officeLocation">
            <strong>{tr(officeNames[level + 1])}</strong>
            <span className="good">{tr("Opens {0}", date(opens))}</span>
          </div>
          <progress
            aria-label={tr("Construction")}
            max={constructionDays[level]}
            value={constructionDays[level] - (opens - g.day)}
          />
        </>
      )}
      {plan && !plan.inTime && (
        <span>{tr("Construction would finish after your term.")}</span>
      )}
      {build && (
        <>
          {build.shortfall > 0 && (
            <progress
              aria-label={tr("Construction funded by underwriting profit")}
              max={build.price}
              value={Math.max(0, build.profit)}
            />
          )}
          {g.products.some(Boolean) && <Outlook g={g} area={area} />}
          <button
            className="primary"
            disabled={!build.canBuild}
            onClick={() => {
              if (!confirm) return setConfirm(true);
              dispatch({ kind: "branch", area, level: build.level });
              setConfirm(false);
            }}
          >
            {confirm
              ? tr("Confirm {0}", money(build.price))
              : tr(
                  level === 0
                    ? "Build sales office"
                    : "Upgrade to regional branch",
                )}
          </button>
          {confirm && (
            <button className="secondary" onClick={() => setConfirm(false)}>
              {tr("Cancel")}
            </button>
          )}
        </>
      )}
      <button className="secondary" onClick={reviewNetwork}>
        {tr("Office network")}
        <ArrowUpRight size={14} />
      </button>
    </>
  );
}

function Outlook({ g, area }: { g: Game; area: number }) {
  const f = branchOutlook(g, area);
  if (!f) return null;
  return (
    <div className="officeForecast">
      <strong>
        {tr("Forecast")}
        <Help label={tr("Forecast")}>
          {tr(
            "One quoting cycle at current prices. Net return subtracts claims, direct costs and extra rent, before extra staffing and overhead. Payback starts at opening.",
          )}
          {f.extraHandlers > 0 &&
            " " +
              tr("Staffing targets a workload of {0}.", pct(100 * f.target))}
        </Help>
      </strong>
      <dl>
        <dt>{tr("Extra policies")}</dt>
        <dd>{rounded(f.policies)}</dd>
        <dt>{tr("Extra premium")}</dt>
        <dd>{money(f.premium)}</dd>
        <dt>{tr("Claims workload")}</dt>
        <dd className={f.extraHandlers > 0 ? "bad" : undefined}>
          {f.load === null ? tr("No handlers") : pct(100 * f.load)}
        </dd>
      </dl>
      <dl className="officeReturn">
        <div>
          <dt>{tr("Net return")}</dt>
          <dd className={f.net > 0 ? "good" : "bad"}>{money(f.net)}</dd>
        </div>
        <div>
          <dt>{tr("Payback")}</dt>
          <dd>{f.payback ? tr("{0} years", decimal(f.payback, 1)) : "—"}</dd>
        </div>
      </dl>
      {f.extraHandlers > 0 && (
        <button className="secondary" onClick={() => go(Screen.Workforce)}>
          {tr("Extra claims handlers")}
          <b>+{rounded(f.extraHandlers)}</b>
          <ArrowUpRight size={14} />
        </button>
      )}
    </div>
  );
}
