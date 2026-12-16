import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { world, type Game } from "../../engine/model";
import { HISTORY, lineFamilies, yearLabel, type Republic } from "../../engine/republic";
import { AwarenessReport } from "./AwarenessReport";
import {
  type Stat,
  type Look,
  statLabel,
  thresholds,
  diverge,
} from "./statistics";
import { dots } from "./dots";
import { rounded } from "../../lib/format";

export function Legend({
  g,
  stat,
  mode,
  t,
  rep,
  look,
}: {
  g: Game;
  stat: Stat;
  mode: "year" | "trend";
  t: number;
  rep: Republic;
  look: Look;
}) {
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 1100);
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 1100px)");
    const resize = () => setCollapsed(narrow.matches);
    narrow.addEventListener("change", resize);
    return () => narrow.removeEventListener("change", resize);
  }, []);
  const unit = mode === "year" ? dots(rep, stat, t).unit : 0;
  const event = stat !== "population" && rep.regionalEvents.find(e =>
    e.factors[stat] && e.t === HISTORY + g.period && g.day > 365 * g.period,
  );
  return (
    <div className="legend">
      <button className="legendTitle" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
        {collapsed ? "Map key" : statLabel(stat)} · {yearLabel(t)} <ChevronDown size={15} />
      </button>
      {!collapsed && (
        <>
          <AwarenessReport g={g} rep={rep} t={t} />
          {event && (
            <div className="ringNote">
              <strong>Live · {world.cities[event.area].label} · {yearLabel(event.t)}</strong>
              <div>{event.title} · {event.detail}</div>
            </div>
          )}
          {stat === "travelIncident" && <div>Medical and baggage incidents on residents’ trips.</div>}
          {stat === "travelDisruption" && <div>Cancelled or interrupted trips by residents.</div>}
          {stat === "waterDamage" && <div>Domestic leaks and burst pipes. Floods are recorded separately.</div>}
          {stat !== "population" && stat !== "fraud" && (
            <div className="ringNote">
              <strong>Products</strong> · {world.lines.filter((_, l) => lineFamilies[l].includes(stat)).join(", ")}
            </div>
          )}
          {mode === "year" ? (
            <>
              <div>
                <b className="dot" /> 1 dot ≈ {rounded(unit)}{" "}
                {stat === "population" ? "residents" : unit === 1 ? "case" : "cases"}
              </div>
              {stat !== "population" && (
                <>
                  <div className="ringNote">Ring colour · % of national rate</div>
                  <Scale stat={stat} />
                </>
              )}
            </>
          ) : (
            <>
              <div className="ringNote">
                {stat === "population"
                  ? "Population as % of " + yearLabel(Math.max(0, t - 10))
                  : Math.min(3, t + 1) + "-year rate as % of " + Math.min(30, t + 1) + "-year local average"}
              </div>
              <Scale stat={stat} />
              <div className="ringNote">Circle size · population</div>
            </>
          )}
          {look.extra.plains && (
            <div>
              <b className="swatch plain" /> Flood plain
            </div>
          )}
          {look.extra.tracks && (
            <div className="hazardKey">
              <span>
                → Storm direction · {mode === "trend" ? yearLabel(Math.max(0, t - 29)) + "–" : ""}
                {yearLabel(t)}
              </span>
            </div>
          )}
          {look.extra.hazards && (
            <div className="hazardKey">
              <span>
                <b className="swatch flood" /> Flood
              </span>
              <span>
                <b className="swatch fire" /> Wildfire
              </span>
              <span>
                <b className="swatch wave" /> Theft wave
              </span>
            </div>
          )}
          {(look.extra.book || look.extra.rivals || look.extra.fraudsters) && (
            <div className="hazardKey">
              {look.extra.book && (
                <span>
                  <b className="swatch own" /> Your policies
                </span>
              )}
              {look.extra.rivals && (
                <span>
                  <b className="swatch veritas" /> Veritas
                </span>
              )}
              {look.extra.rivals && (
                <span>
                  <b className="swatch harbour" /> Harbour
                </span>
              )}
              {look.extra.fraudsters && (
                <span>
                  <b className="swatch fraud" /> Fraud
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
          {bands[i]}
        </span>
      ))}
    </div>
  );
}
