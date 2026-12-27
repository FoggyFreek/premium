import { Slider } from "../../components/Slider";
import {
  changeRegion,
  regionFactor,
  REGION_MAX,
  REGION_MIN,
  REGION_STEP,
  world,
  type LocalPrices,
  type Product,
} from "../../engine/model";
import { money } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("products");
const percent = (factor: number) => Math.round((factor - 1) * 100);

export function RegionalSliders({
  split,
  product,
  update,
}: {
  split: boolean;
  product: Product;
  update: (patch: Partial<Product>) => void;
}) {
  return world.cities.map((c, area) => {
    const region = tr(c.label);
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
            label={zone && (zone === "city" ? tr("City") : tr("Outskirts"))}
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
        {split && row("city")}
        {split && row("towns")}
      </div>
    );
  });
}
