import { Slider } from "../../components/Slider";
import { countryStatistics } from "../../engine/awareness";
import {
  changeRegion,
  regionFactor,
  REGION_MAX,
  REGION_MIN,
  REGION_STEP,
  world,
  type Game,
  type LocalPrices,
  type Product,
} from "../../engine/model";
import { settlementRisks } from "../../engine/productResearch";
import { published } from "../../engine/republic";
import { decimal, money } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("products");
const percent = (factor: number) => Math.round((factor - 1) * 100);

export function RegionalSliders({
  g,
  line,
  product,
  update,
}: {
  g: Game;
  line: number;
  product: Product;
  update: (patch: Partial<Product>) => void;
}) {
  const rep = countryStatistics(g);
  return world.cities.map((c, area) => {
    const region = tr(c.label);
    const risk = settlementRisks(rep, line, area, published(g.period));
    function row(zone?: keyof LocalPrices) {
      const factor = regionFactor(product, area, zone);
      return (
        <div className="localPrice">
          <Slider
            title={
              !zone
                ? region
                : zone === "city"
                  ? tr("City in {0}", region)
                  : tr("Outskirts in {0}", region)
            }
            label={
              zone && (
                <>
                  {zone === "city" ? tr("City") : tr("Outskirts")}
                  <small>{decimal(risk[zone], 2)}×</small>
                </>
              )
            }
            min={percent(REGION_MIN)}
            max={percent(REGION_MAX)}
            step={REGION_STEP * 100}
            value={percent(factor)}
            unit="%"
            set={(v) => update(changeRegion(product, area, 1 + v / 100, zone))}
          />
          <b>{money(product.base * factor)}</b>
        </div>
      );
    }
    return (
      <div
        key={area}
        className="regionalPrices"
        role="group"
        aria-label={tr("Prices in {0}", region)}
      >
        {row()}
        {row("city")}
        {row("towns")}
      </div>
    );
  });
}
