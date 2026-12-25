import { useMemo, useState } from "react";
import { BookOpen } from "lucide-react";
import { usePhone } from "../../components/usePhone";
import type { Game } from "../../engine/model";
import { publicEras } from "../../engine/eraResearch";
import { HistoryArchive } from "./HistoryArchive";
import { yearLabel, HISTORY, type Republic } from "../../engine/republic";
import {
  type Stat,
  nationalValue,
  known,
  statShort,
  statUnit,
} from "./statistics";
import { rounded, decimal } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("map");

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
  setStat,
  area,
}: {
  rep: Republic;
  g: Game;
  stat: Stat;
  t: number;
  pub: number;
  mode: "year" | "trend";
  setMode: (m: "year" | "trend") => void;
  setPick: (t: number | null) => void;
  setStat: (s: Stat) => void;
  area: number;
}) {
  const [over, setOver] = useState(-1);
  const phone = usePhone();
  const [archive, setArchive] = useState(false);
  const eras = publicEras(rep, g);
  const series = useMemo(
    () => Array.from({ length: pub }, (_, k) => nationalValue(rep, stat, k)),
    [rep, stat, pub],
  );
  const counts = useMemo(() => {
    const out = Array.from({ length: pub }, () => ({
      storm: 0,
      flood: 0,
      fire: 0,
      theft: 0,
    }));
    for (const h of rep.hazards)
      if (h.t < pub && known(h, pub, g.day)) out[h.t][h.kind]++;
    return out;
  }, [rep, pub, g.day]);
  const max = Math.max(...series) * 1.08 || 1,
    min = stat === "population" ? Math.min(...series) * 0.9 : 0;
  const shown = !phone && over >= 0 ? over : t;
  const ev = counts[shown];
  const active = eras.filter(
    (e) => e.start <= shown && (e.end === null || e.end > shown),
  );
  return (
    <>
      <div className="timeline">
        <div className="modes" role="group" aria-label={tr("Map view")}>
          <button
            aria-pressed={mode === "year"}
            className={mode === "year" ? "on" : ""}
            onClick={() => setMode("year")}
          >
            {tr("Year")}
          </button>
          <button
            aria-pressed={mode === "trend"}
            className={mode === "trend" ? "on" : ""}
            onClick={() => setMode("trend")}
          >
            {tr("Trend")}
          </button>
        </div>
        <div className="years" onPointerLeave={() => setOver(-1)}>
          <div className="readout">
            <b>{yearLabel(shown)}</b>{" "}
            {tr("National {0}", tr(statShort(stat)).toLowerCase())}{" "}
            {stat === "population"
              ? rounded(series[shown])
              : decimal(series[shown], 1) + " " + tr(statUnit(stat))}
            {ev && (ev.storm || ev.flood || ev.fire || ev.theft) ? (
              <em>
                {tr(
                  [
                    ev.storm && ev.storm + " storm" + (ev.storm > 1 ? "s" : ""),
                    ev.flood && ev.flood + " flood" + (ev.flood > 1 ? "s" : ""),
                    ev.fire && ev.fire + " wildfire" + (ev.fire > 1 ? "s" : ""),
                    ev.theft &&
                      ev.theft + " theft wave" + (ev.theft > 1 ? "s" : ""),
                  ]
                    .filter(Boolean)
                    .join(" · "),
                )}
              </em>
            ) : null}
            {active.length > 0 && (
              <em
                className="eraName"
                title={active.map((e) => tr(e.name)).join(" · ")}
              >
                {tr(active[0].name)}
                {tr(active.length > 1 && " +" + (active.length - 1))}
              </em>
            )}
          </div>
          {phone ? (
            <input
              type="range"
              min={0}
              max={pub - 1}
              value={t}
              aria-label={tr("Year")}
              aria-valuetext={String(yearLabel(t))}
              onChange={(e) =>
                setPick(
                  e.target.valueAsNumber === pub - 1
                    ? null
                    : e.target.valueAsNumber,
                )
              }
            />
          ) : (
            <div className="bars">
              {series.map((v, k) => (
                <button
                  key={k}
                  className={
                    (k === t ? "on " : "") + (k >= HISTORY ? "played" : "")
                  }
                  onPointerEnter={() => setOver(k)}
                  onClick={() => setPick(k === pub - 1 ? null : k)}
                  aria-pressed={k === t}
                  aria-label={String(yearLabel(k))}
                >
                  <span
                    style={{
                      height:
                        Math.max(3, ((v - min) / (max - min)) * 100) + "%",
                    }}
                  />
                  <i>
                    {counts[k].flood > 0 && <b className="flood" />}
                    {counts[k].storm > 0 && <b className="storm" />}
                    {counts[k].fire > 0 && <b className="fire" />}
                    {counts[k].theft > 0 && <b className="wave" />}
                  </i>
                </button>
              ))}
            </div>
          )}
          <div className="axis">
            <span>{yearLabel(0)}</span>
            {pub > HISTORY && (
              <span style={{ left: (HISTORY / pub) * 100 + "%" }}>
                {tr("▲ Play")}
              </span>
            )}
            <span>{yearLabel(pub - 1)}</span>
          </div>
        </div>
        <button
          className="historyToggle"
          aria-expanded={archive}
          onClick={() => {
            if (!archive) {
              const through = t === pub - 1 && g.day > g.period * 365 ? pub : t;
              const first = eras.find(
                (e) =>
                  e.start <= through && (e.end === null || e.end > through),
              );
              if (
                first?.families.length &&
                !first.families.some((f) => f === stat)
              )
                setStat(first.families[0]);
            }
            setArchive(!archive);
          }}
        >
          <BookOpen size={18} /> {tr("History")}
        </button>
      </div>
      {archive && (
        <HistoryArchive
          rep={rep}
          g={g}
          eras={eras}
          t={t}
          pub={pub}
          stat={stat}
          initialArea={area}
          setStat={setStat}
          setPick={setPick}
          close={() => setArchive(false)}
        />
      )}
    </>
  );
}
