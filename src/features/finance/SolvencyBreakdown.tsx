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
import { money, pct } from "../../lib/format";

export function SolvencyBreakdown({ game: g }: { game: Game }) {
  const assets = capital(g);
  const r = capitalRequirements(g);
  const percent = solvency(assets, r.total);
  const margin = assets - (r.total * g.p.solvency) / 100;
  return (
    <div className="solvencyDetail">
      <div className="solvencyFormula">
        <strong className={percent < g.p.warning ? "bad" : "good"}>
          {pct(percent)}
        </strong>
        <div>
          Capital ÷ required capital × 100
          <p>
            {money(assets)} ÷ {money(r.total)} × 100
          </p>
        </div>
      </div>
      <dl>
        <dt>Cash</dt>
        <dd>{money(g.cash)}</dd>
        <dt>Bonds at market value</dt>
        <dd>{money(bonds(g))}</dd>
        <dt>Equities at market value</dt>
        <dd>{money(equities(g))}</dd>
        <dt>Capital</dt>
        <dd>{money(assets)}</dd>
      </dl>
      <dl>
        <dt>Operating minimum</dt>
        <dd>{money(r.base)}</dd>
        <dt>
          Premium reserve
          <p>
            {pct(g.p.reserveRate * 100)} of {money(g.annual)} annual premium
            {r.reserveShare !== 1 &&
              " × " + pct(r.reserveShare * 100) + " booked"}
          </p>
        </dt>
        <dd>{money(r.premiums)}</dd>
        <dt>Open claims handled in-house</dt>
        <dd>{money(r.claims)}</dd>
        <dt>Open claims handled by partners</dt>
        <dd>{money(r.partnerClaims)}</dd>
        <dt>Reinsurance credit</dt>
        <dd>{money(-r.credit || 0)}</dd>
        <dt>Bond risk · {pct(bondWeight * 100)}</dt>
        <dd>{money(r.bondCharge)}</dd>
        <dt>Equity risk · {pct(equityWeight(g) * 100)}</dt>
        <dd>{money(r.equityCharge)}</dd>
        {r.shortCharge > 0 && <>
          <dt>Short margin · {pct(shortMargin * 100)} of {money(shorts(g))}</dt>
          <dd>{money(r.shortCharge)}</dd>
        </>}
        <dt>Required capital</dt>
        <dd>{money(r.total)}</dd>
      </dl>
      <p>
        <strong className={margin < 0 ? "bad" : "good"}>
          {money(Math.abs(margin))}
        </strong>{" "}
        {margin < 0 ? "below" : "above"} the {g.p.solvency}% minimum. The
        regulator watches solvency below {g.p.warning}%.
      </p>
      <p>
        <SolvencyInsight />
        Investments count toward capital at today’s prices. Buying adds a risk
        charge to required capital. Trading fees reduce cash.
      </p>
    </div>
  );
}
