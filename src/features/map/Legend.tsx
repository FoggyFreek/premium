import { PartnerLogo, rivals } from "../../components/Carrier";
import { usePhone } from "../../components/usePhone";
import { useEffect, useState } from "react";
import { ChartNoAxesColumnIncreasing, ChevronDown } from "lucide-react";
import { world, type Game } from "../../engine/model";
import {
  HISTORY,
  lineFamilies,
  yearLabel,
  type Republic,
} from "../../engine/republic";
import { AwarenessReport } from "./AwarenessReport";
import { ActivityKey } from "./ActivityBlips";
import {
  type Stat,
  type Look,
  statLabel,
  thresholds,
  diverge,
} from "./statistics";
import { densityRamp } from "./heatmap";
import { metrics } from "./demographics";
import { DemographicKey } from "./DemographicControls";
import { rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("map");

export function Legend({
  g,
  stat,
  mode,
  t,
  rep,
  look,
  policyMax,
  compact,
}: {
  g: Game;
  stat: Stat;
  mode: "year" | "trend";
  t: number;
  rep: Republic;
  look: Look;
  policyMax?: number;
  compact?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(
    () => !!compact || window.innerWidth <= 1100,
  );
  const phone = usePhone();
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 1100px)");
    const resize = () => setCollapsed(!!compact || narrow.matches);
    narrow.addEventListener("change", resize);
    return () => narrow.removeEventListener("change", resize);
  }, [compact]);
  const event =
    stat !== "population" &&
    rep.regionalEvents.find(
      (e) =>
        e.factors[stat] && e.t === HISTORY + g.period && g.day > 365 * g.period,
    );
  return (
    <div className="legend">
      <button
        className="legendTitle"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed(!collapsed)}
      >
        {tr(
          collapsed
            ? "Map key"
            : look.demographic
              ? metrics[look.demographic.filter.metric]
              : statLabel(stat),
        )}{" "}
        {(!phone || !collapsed) && (
          <>
            ·{" "}
            {look.demographic && look.demographic.filter.metric !== "population"
              ? tr("Current sample")
              : yearLabel(t)}{" "}
          </>
        )}
        <ChevronDown size={15} />
      </button>
      {!collapsed && (
        <>
          {look.demographic ? (
            <DemographicKey data={look.demographic} />
          ) : (
            <AwarenessReport g={g} rep={rep} t={t} />
          )}
          {event && (
            <div className="ringNote">
              <strong>
                {tr("Live ·")} {tr(world.cities[event.area].label)} ·{" "}
                {yearLabel(event.t)}
              </strong>
              <div>
                {tr(event.title)} · {tr(event.detail)}
              </div>
            </div>
          )}
          {stat === "travelIncident" && (
            <div>
              {tr("Medical and baggage incidents on residents’ trips.")}
            </div>
          )}
          {stat === "travelDisruption" && (
            <div>{tr("Cancelled or interrupted trips by residents.")}</div>
          )}
          {stat === "waterDamage" && (
            <div>
              {tr(
                "Domestic leaks and burst pipes. Floods are recorded separately.",
              )}
            </div>
          )}
          {stat !== "population" && stat !== "fraud" && (
            <div className="ringNote">
              <strong>{tr("Products")}</strong> ·{" "}
              {world.lines
                .filter((_, l) => lineFamilies[l].includes(stat))
                .map((line) => tr(line))
                .join(", ")}
            </div>
          )}
          {stat !== "population" && mode === "year" && (
            <div className="densityKey">
              <strong>{tr("Relative incident volume")}</strong>
              <span>{tr("Low")}</span>
              <div
                style={{ background: `linear-gradient(90deg, ${densityRamp})` }}
              />
              <span>{tr("High")}</span>
            </div>
          )}
          {mode === "year" && stat !== "population" && (
            <>
              <div className="ringNote">
                {tr("Ring colour · % of national rate")}
              </div>
              <Scale stat={stat} />
            </>
          )}
          {mode === "trend" && (
            <>
              <div className="ringNote">
                {tr(
                  stat === "population"
                    ? "Population as % of " + yearLabel(Math.max(0, t - 10))
                    : Math.min(3, t + 1) +
                        "-year rate as % of " +
                        Math.min(30, t + 1) +
                        "-year local average",
                )}
              </div>
              <Scale stat={stat} />
            </>
          )}
          {policyMax !== undefined && (
            <>
              <div className="policyKey">
                <ChartNoAxesColumnIncreasing size={16} aria-hidden="true" />
                {policyMax
                  ? tr(
                      "Your policies today · tallest bar {0}",
                      rounded(policyMax),
                    )
                  : tr("No active policies in towns or cities")}
              </div>
              <ActivityKey />
            </>
          )}
          {look.extra.plains && (
            <div>
              <b className="swatch plain" /> {tr("Flood plain")}
            </div>
          )}
          {look.extra.tracks && (
            <div className="hazardKey">
              <span>
                {tr("→ Storm direction ·")}{" "}
                {tr(
                  mode === "trend" ? yearLabel(Math.max(0, t - 29)) + "–" : "",
                )}
                {yearLabel(t)}
              </span>
            </div>
          )}
          {look.extra.hazards && (
            <div className="hazardKey">
              <span>
                <b className="swatch flood" /> {tr("Flood")}
              </span>
              <span>
                <b className="swatch fire" /> {tr("Wildfire")}
              </span>
              <span>
                <b className="swatch wave" /> {tr("Theft wave")}
              </span>
            </div>
          )}
          {(look.extra.rivals || look.extra.fraudsters) && (
            <div className="hazardKey">
              {look.extra.rivals &&
                rivals.map(({ name }) => (
                  <span key={name}>
                    <PartnerLogo name={name} size={18} />
                    {tr(name)}
                  </span>
                ))}
              {look.extra.fraudsters && (
                <span>
                  <b className="swatch fraud" /> {tr("Fraud")}
                </span>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
function Scale({ stat }: { stat: Stat }) {
  const [a, b, c, d] = thresholds(stat);
  const bands = [`<${a}%`, `${a}–${b}%`, `${b}–${c}%`, `${c}–${d}%`, `≥${d}%`];
  return (
    <div className="divScale">
      {diverge.map((c, i) => (
        <span key={c}>
          <b style={{ background: c }} />
          {tr(bands[i])}
        </span>
      ))}
    </div>
  );
}
