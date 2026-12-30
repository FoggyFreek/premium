import { Metrics } from "../../components/Metrics";
import { SolvencyInsight } from "../../components/SolvencyInsight";
import {
  type Game,
  bonds,
  bondWeight,
  capital,
  capitalRequirements,
  equities,
  equityWeight,
  shortMargin,
  shorts,
  solvency,
} from "../../engine/model";
import { date, decimal, money, pct } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("finance");

export function SolvencyBreakdown({ game: g }: { game: Game }) {
  const assets = capital(g);
  const r = capitalRequirements(g);
  const percent = solvency(assets, r.total);
  const margin = assets - (r.total * g.p.solvency) / 100;
  const review = g.solvencyReview;
  return (
    <div className="solvencyDetail">
      <div className="solvencyFormula">
        <strong className={percent < g.p.warning ? "bad" : "good"}>
          {pct(percent)}
        </strong>
        <div>
          {tr("Capital ÷ required capital × 100")}
          <p>
            {money(assets)} ÷ {money(r.total)} × 100
          </p>
        </div>
      </div>
      {review && !g.ending && g.day < review.checkB && (
        <Metrics
          items={[
            g.day < review.checkA && [
              tr("Check A on {0}", date(review.checkA - 1)),
              "> " + decimal(review.initial, 2) + "%",
            ],
            [
              tr("Check B on {0}", date(review.checkB - 1)),
              "> " + g.p.solvency + "%",
            ],
          ]}
        />
      )}
      <dl>
        <dt>{tr("Cash")}</dt>
        <dd>{money(g.cash)}</dd>
        <dt>{tr("Bonds at market value")}</dt>
        <dd>{money(bonds(g))}</dd>
        <dt>{tr("Equities at market value")}</dt>
        <dd>{money(equities(g))}</dd>
        <dt>{tr("Capital")}</dt>
        <dd>{money(assets)}</dd>
      </dl>
      <dl>
        <dt>{tr("Operating minimum")}</dt>
        <dd>{money(r.base)}</dd>
        <dt>
          {tr("Premium requirement")}
          <p>
            {pct(g.p.reserveRate * 100)} {tr("of")} {money(g.annual)}{" "}
            {tr("annual premium")}
            {tr(
              r.reserveShare !== 1 &&
                " × " + pct(r.reserveShare * 100) + " booked",
            )}
          </p>
        </dt>
        <dd>{money(r.premiums)}</dd>
        <dt>{tr("Open claims handled in-house")}</dt>
        <dd>{money(r.claims)}</dd>
        <dt>{tr("Open claims handled by partners")}</dt>
        <dd>{money(r.partnerClaims)}</dd>
        <dt>{tr("Reinsurance credit")}</dt>
        <dd>{money(-r.credit || 0)}</dd>
        <dt>
          {tr("Bond risk ·")} {pct(bondWeight * 100)}
        </dt>
        <dd>{money(r.bondCharge)}</dd>
        <dt>
          {tr("Equity risk ·")} {pct(equityWeight(g) * 100)}
        </dt>
        <dd>{money(r.equityCharge)}</dd>
        {r.shortCharge > 0 && (
          <>
            <dt>
              {tr("Short margin ·")} {pct(shortMargin * 100)} {tr("of")}{" "}
              {money(shorts(g))}
            </dt>
            <dd>{money(r.shortCharge)}</dd>
          </>
        )}
        <dt>{tr("Required capital")}</dt>
        <dd>{money(r.total)}</dd>
      </dl>
      <Metrics
        items={[
          [tr("Minimum solvency"), "> " + g.p.solvency + "%"],
          [tr("Regulator watch"), "< " + g.p.warning + "%"],
          [
            tr(margin < 0 ? "Shortfall" : "Headroom"),
            <span className={margin < 0 ? "bad" : "good"}>
              {money(Math.abs(margin))}
            </span>,
          ],
        ]}
      />
      <p>
        <SolvencyInsight />
        {tr(
          "Investments count toward capital at today’s prices. Buying adds a risk charge to required capital. Trading fees reduce cash.",
        )}
      </p>
    </div>
  );
}
