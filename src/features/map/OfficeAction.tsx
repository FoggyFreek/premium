import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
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
  const [estimate, setEstimate] = useState(false);
  const city = world.cities[area].name;
  const level = officeLevel(g, area);
  const { opens } = g.offices[area];
  const plan = officePreview(g, area);
  return (
    <>
      <strong>
        {city} · {tr(officeNames[level])}
      </strong>
      <span>
        {tr(
          "Access applies to new direct sales across the province. Renewals and partners keep their reach.",
        )}
      </span>
      <dl>
        <dt>{tr("Market access")}</dt>
        <dd>
          {rounded(100 * access[level])}%
          {opens || plan ? " → " + rounded(100 * access[level + 1]) + "%" : ""}
        </dd>
        <dt>{tr("Annual rent")}</dt>
        <dd>{money(officeRent(g, area))}</dd>
      </dl>
      {opens > 0 && (
        <>
          <strong className="good">
            {tr(officeNames[level + 1])} · {tr("Opens {0}", date(opens))}
          </strong>
          <progress
            aria-label={tr("Construction")}
            max={constructionDays[level]}
            value={constructionDays[level] - (opens - g.day)}
          />
        </>
      )}
      {plan &&
        (plan.inTime ? (
          <>
            <strong>
              {tr(officeNames[plan.level])} · {tr("{0} days", plan.days)}
            </strong>
            <dl>
              <dt>{tr("Construction")}</dt>
              <dd>{money(plan.price)}</dd>
              <dt>{tr("Extra annual rent")}</dt>
              <dd>{money(plan.extraRent)}</dd>
              <dt>{tr("Underwriting profit to date")}</dt>
              <dd>{money(Math.floor(plan.profit))}</dd>
            </dl>
            {plan.shortfall > 0 ? (
              <>
                <progress
                  aria-label={tr("Construction funded by underwriting profit")}
                  max={plan.price}
                  value={Math.max(0, plan.profit)}
                />
                <span>
                  {tr(
                    "Earn another {0} from insurance to build here. Investment gains do not count.",
                    money(Math.ceil(plan.shortfall)),
                  )}
                </span>
              </>
            ) : (
              <strong className="good">
                {tr("Underwriting profit covers construction.")}
              </strong>
            )}
            {g.products.some(Boolean) && (
              <details
                open={estimate}
                onToggle={(e) => setEstimate(e.currentTarget.open)}
              >
                <summary>{tr("Estimate return and workload")}</summary>
                {estimate && <Outlook g={g} area={area} />}
              </details>
            )}
            {g.cash < plan.price && (
              <span className="bad">
                {tr("Insufficient funds for construction.")}
              </span>
            )}
            <button
              className="primary"
              disabled={!plan.canBuild}
              onClick={() => {
                if (!confirm) {
                  setEstimate(true);
                  return setConfirm(true);
                }
                dispatch({ kind: "branch", area, level: plan.level });
                setConfirm(false);
              }}
            >
              {confirm
                ? tr("Confirm · {0}", money(plan.price))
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
        ) : (
          <span>{tr("Construction would finish after your term.")}</span>
        ))}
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
    <>
      <dl>
        <dt>{tr("Extra policies")}</dt>
        <dd>{rounded(f.policies)}</dd>
        <dt>{tr("Projected claims workload")}</dt>
        <dd className={f.extraHandlers > 0 ? "bad" : undefined}>
          {f.load === null ? tr("No handlers") : pct(100 * f.load)}
        </dd>
        <dt>{tr("Extra premium")}</dt>
        <dd>{money(f.premium)}</dd>
        <dt>{tr("After claims, direct costs and extra rent")}</dt>
        <dd className={f.net > 0 ? "good" : "bad"}>{money(f.net)}</dd>
        <dt>{tr("Payback after opening")}</dt>
        <dd>{f.payback ? tr("{0} years", decimal(f.payback, 1)) : "—"}</dd>
      </dl>
      {f.extraHandlers > 0 && (
        <button className="secondary" onClick={() => go(Screen.Workforce)}>
          {tr(
            "Extra claims handlers for {0} workload · {1}",
            pct(100 * f.target),
            f.extraHandlers,
          )}
          <ArrowUpRight size={14} />
        </button>
      )}
      <span>
        {tr(
          "One full quoting cycle at current prices, before extra staffing and overhead.",
        )}
      </span>
    </>
  );
}
