import { useMemo, useState } from "react";
import type { Game } from "../../engine/model";
import { yearLabel, HISTORY, type Republic } from "../../engine/republic";
import {
  type Stat,
  nationalValue,
  known,
  statShort,
  statUnit,
} from "./statistics";
import { rounded } from "../../lib/format";

// National figures per year, with the year's hazards; click a year to map it.
export function Timeline({
  rep,
  g,
  stat,
  t,
  pub,
  mode,
  setMode,
  setPick,
}: {
  rep: Republic;
  g: Game;
  stat: Stat;
  t: number;
  pub: number;
  mode: "year" | "trend";
  setMode: (m: "year" | "trend") => void;
  setPick: (t: number | null) => void;
}) {
  const [over, setOver] = useState(-1);
  const series = useMemo(
    () => Array.from({ length: pub }, (_, k) => nationalValue(rep, stat, k)),
    [rep, stat, pub],
  );
  const counts = useMemo(() => {
    const out = Array.from({ length: pub }, () => ({ storm: 0, flood: 0, fire: 0, theft: 0 }));
    for (const h of rep.hazards) if (h.t < pub && known(h, pub, g.day)) out[h.t][h.kind]++;
    return out;
  }, [rep, pub, g.day]);
  const max = Math.max(...series) * 1.08 || 1,
    min = stat === "population" ? Math.min(...series) * 0.9 : 0;
  const shown = over >= 0 ? over : t;
  const ev = counts[shown];
  return (
    <div className="timeline">
      <div className="modes" role="group" aria-label="Map view">
        <button aria-pressed={mode === "year"} className={mode === "year" ? "on" : ""} onClick={() => setMode("year")}>
          Year
        </button>
        <button aria-pressed={mode === "trend"} className={mode === "trend" ? "on" : ""} onClick={() => setMode("trend")}>
          Trend
        </button>
      </div>
      <div className="years" onPointerLeave={() => setOver(-1)}>
        <div className="readout">
          <b>{yearLabel(shown)}</b> National {statShort(stat).toLowerCase()} {stat === "population" ? rounded(series[shown]) : series[shown].toFixed(1) + " " + statUnit(stat)}
          {ev && (ev.storm || ev.flood || ev.fire || ev.theft) ? (
            <em>
              {[
                ev.storm && ev.storm + " storm" + (ev.storm > 1 ? "s" : ""),
                ev.flood && ev.flood + " flood" + (ev.flood > 1 ? "s" : ""),
                ev.fire && ev.fire + " wildfire" + (ev.fire > 1 ? "s" : ""),
                ev.theft && ev.theft + " theft wave" + (ev.theft > 1 ? "s" : ""),
              ]
                .filter(Boolean)
                .join(" · ")}
            </em>
          ) : null}
        </div>
        <div className="bars">
          {series.map((v, k) => (
            <button
              key={k}
              className={(k === t ? "on " : "") + (k >= HISTORY ? "played" : "")}
              onPointerEnter={() => setOver(k)}
              onClick={() => setPick(k === pub - 1 ? null : k)}
              aria-pressed={k === t}
              aria-label={String(yearLabel(k))}
            >
              <span style={{ height: Math.max(3, ((v - min) / (max - min)) * 100) + "%" }} />
              <i>
                {counts[k].flood > 0 && <b className="flood" />}
                {counts[k].storm > 0 && <b className="storm" />}
                {counts[k].fire > 0 && <b className="fire" />}
                {counts[k].theft > 0 && <b className="wave" />}
              </i>
            </button>
          ))}
        </div>
        <div className="axis">
          <span>{yearLabel(0)}</span>
          {pub > HISTORY && <span style={{ left: (HISTORY / pub) * 100 + "%" }}>▲ Play</span>}
          <span>{yearLabel(pub - 1)}</span>
        </div>
      </div>
    </div>
  );
}
