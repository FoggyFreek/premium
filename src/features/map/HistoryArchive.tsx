import { Metrics } from "../../components/Metrics";
import { useState, useRef, useEffect } from "react";
import { viewedForecast } from "../../stores/career";
import { visiting } from "../../stores/game";
import {
  BookOpen,
  ChartNoAxesCombined,
  Landmark,
  RotateCcw,
  X,
} from "lucide-react";
import { ArchivePrint } from "./ArchivePrint";
import { EconomicTimeline } from "./EconomicTimeline";
import { InvestigationLeads } from "./InvestigationLeads";
import { EraBriefing, EraLeads, readEra, type Reading } from "./EraBriefing";
import { world, type Game } from "../../engine/model";
import {
  historySeries,
  investigateEra,
  type PublicEra,
} from "../../engine/eraResearch";
import { HISTORY, yearLabel, type Republic } from "../../engine/republic";
import { earlySignals } from "../../engine/risk";
import { interpretations } from "../../engine/eraContext";
import { dataDown } from "../../engine/systems";
import { rounded, decimal } from "../../lib/format";
import {
  known,
  statLabel,
  statShort,
  stats,
  statUnit,
  type Stat,
} from "./statistics";
import { translator } from "../../lib/i18n";

const tr = translator("map");

type Props = {
  rep: Republic;
  g: Game;
  eras: PublicEra[];
  t: number;
  pub: number;
  stat: Stat;
  initialArea: number;
  setStat: (s: Stat) => void;
  setPick: (t: number | null) => void;
  close: () => void;
};

const format = (stat: Stat, n: number) =>
  stat === "population" ? rounded(n) : decimal(n, 2);
const period = (e: PublicEra) =>
  e.end === e.start + 1
    ? String(yearLabel(e.start))
    : yearLabel(e.start) +
      (e.end === null ? "–present" : "–" + yearLabel(e.end - 1));

export function HistoryArchive({
  rep,
  g,
  eras,
  t,
  pub,
  stat,
  initialArea,
  setStat,
  setPick,
  close,
}: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  const reveal = () => {
    if (sheet.current) {
      sheet.current.scrollTop = 0;
      for (const child of sheet.current.querySelectorAll(
        ".archiveColumns, .archiveFigures",
      ))
        child.scrollTop = 0;
    }
    setHover(null);
  };
  const chooseStat = (s: Stat) => {
    if (active && active.families.some((f) => f === s)) {
      if (!reviewing) select(active.name + active.start);
    } else {
      select(null);
      setFollowUp(null);
    }
    setStat(s);
    reveal();
  };
  const [area, setArea] = useState(initialArea);
  const [economy, setEconomy] = useState(false);
  const [selected, select] = useState<string | null>(null);
  const [followUp, setFollowUp] = useState<{
    era: PublicEra;
    year: number;
  } | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const years = pub + Number(g.day > g.period * 365);
  const through = t === pub - 1 ? years - 1 : t;
  const picked = eras.find(
    (e) =>
      e.name + e.start === selected &&
      e.start <= through &&
      (e.end === null || e.end > t),
  );
  const reviewing =
    followUp?.year === t
      ? eras.find(
          (e) => e.name === followUp.era.name && e.start === followUp.era.start,
        )
      : undefined;
  const matches = (e: PublicEra) => e.families.some((f) => f === stat);
  const record =
    (reviewing && matches(reviewing) && reviewing) ||
    (picked && matches(picked) && picked) ||
    eras.find(
      (e) =>
        e.start <= through && (e.end === null || e.end > through) && matches(e),
    );
  const active = economy
    ? (picked ??
      (record && record.start <= t && (record.end === null || record.end > t)
        ? record
        : eras.find((e) => e.start <= t && (e.end === null || e.end > t))))
    : record;
  const reading =
    !economy &&
    active &&
    stat !== "population" &&
    g.teams[3].count > 0 &&
    !dataDown(g) &&
    interpretations[active.name]
      ? readEra(rep, active, eras, area, stat, t)
      : undefined;
  const series = economy ? [] : historySeries(rep, stat, area, pub);
  const max = Math.max(...series) || 1;
  const shown = hover ?? t;
  const pickYear = (year: number) => {
    setFollowUp(null);
    setPick(year >= pub - 1 ? null : year);
  };
  const sectors =
    area < 0
      ? []
      : Object.entries(rep.economy[t][area].sectors).sort(
          (a, b) => b[1] - a[1],
        );
  const openEra = (id: string) => {
    reveal();
    const era = id
      ? eras.find((e) => e.name + e.start === id)
      : eras.find((e) => e.start < years && (e.end === null || e.end >= years));
    // Keep a related series selected when comparing eras. Otherwise start
    // with the first public statistic linked to this story.
    if (era?.families.length && !era.families.some((f) => f === stat)) {
      setStat(era.families[0]);
    }
    select(id || null);
    pickYear((era?.end ?? pub) - 1);
  };
  return (
    <section
      className="historyArchive"
      aria-label={tr("Valdorian history")}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="historyHead">
        <div className="archiveSeal" aria-hidden="true">
          <Landmark size={23} />
        </div>
        <div className="archiveTitle">
          <small>{tr("Republic of Valdoria")}</small>
          <h2>{tr("National Archives")}</h2>
        </div>
        <div
          className="archiveViews"
          role="group"
          aria-label={tr("Archive view")}
        >
          <button aria-pressed={!economy} onClick={() => setEconomy(false)}>
            <BookOpen size={15} />
            {tr("Records")}
          </button>
          <button aria-pressed={economy} onClick={() => setEconomy(true)}>
            <ChartNoAxesCombined size={15} />
            {tr("Economy")}
          </button>
        </div>
        {!economy && (
          <div className="archiveControls">
            <select
              aria-label={tr("History region")}
              value={area}
              onChange={(e) => {
                setArea(Number(e.target.value));
                reveal();
              }}
            >
              <option value={-1}>{tr("National")}</option>
              {world.cities.map((c, i) => (
                <option key={i} value={i}>
                  {tr(c.label)}
                </option>
              ))}
            </select>
            <select
              aria-label={tr("History statistic")}
              value={stat}
              onChange={(e) => chooseStat(e.target.value as Stat)}
            >
              {stats
                .filter((s) => s.unlock <= g.teams[3].count)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {tr(statLabel(s.id))}
                  </option>
                ))}
            </select>
          </div>
        )}
        <button autoFocus onClick={close} aria-label={tr("Close history")}>
          <X size={20} />
        </button>
      </div>
      <div className="historyBody">
        <div className="archiveIndex">
          <h3>
            {tr("National eras")} <span>{eras.length}</span>
          </h3>
          <select
            aria-label={tr("Choose an era")}
            value={active ? active.name + active.start : ""}
            onChange={(e) => openEra(e.target.value)}
          >
            <option value="">{tr("All eras")}</option>
            {eras.map((e) => (
              <option key={e.name + e.start} value={e.name + e.start}>
                {tr(period(e))} · {tr(e.name)}
              </option>
            ))}
          </select>
          <div className="archiveRows">
            {eras.map((e) => {
              const start = Math.max(0, e.start);
              return (
                <button
                  key={e.name + e.start}
                  className="eraRow"
                  aria-pressed={e === active}
                  onClick={() => openEra(e.name + e.start)}
                >
                  <span>{tr(period(e))}</span>
                  <b>{tr(e.name)}</b>
                  <i>
                    <u
                      style={{
                        left: (100 * start) / years + "%",
                        width: (100 * ((e.end ?? years) - start)) / years + "%",
                      }}
                    />
                  </i>
                </button>
              );
            })}
          </div>
        </div>
        {economy ? (
          <EconomicTimeline
            rep={rep}
            period={g.period}
            era={active}
            t={t}
            pickYear={pickYear}
          />
        ) : (
          <div className="archiveSheet" ref={sheet}>
            <div className="eraDetail">
              <ArchivePrint era={active} />
              <div className="eraCopy">
                <small>
                  {tr(active ? period(active) : yearLabel(through))}{" "}
                  <span>◆</span>{" "}
                  {tr(
                    reviewing
                      ? "Follow-up through " + yearLabel(t)
                      : "National record",
                  )}
                </small>
                <h3>{tr(active?.name ?? "A year in Valdoria")}</h3>
                <p>
                  {tr(
                    active?.description ??
                      "Explore the annual figures and local reports, or choose another era.",
                  )}
                </p>
                {active?.families.map((f) => (
                  <button
                    key={f}
                    onClick={() => chooseStat(f)}
                    aria-pressed={stat === f}
                  >
                    {tr(statShort(f))}
                  </button>
                ))}
              </div>
            </div>
            <div className="archiveColumns">
              <div className="archiveFigures">
                {reading && <EraBriefing reading={reading} setArea={setArea} />}
                <div className="annualReadout">
                  <small>
                    {tr(area < 0 ? "National" : world.cities[area].label)}{" "}
                    {tr("figures ·")} {yearLabel(shown)}
                  </small>
                  {!reading && <h3>{tr(statLabel(stat))}</h3>}
                  <p className="archiveValue">
                    <strong>{format(stat, series[shown])}</strong>{" "}
                    {tr(statUnit(stat))}
                  </p>
                </div>
                <div
                  className="historyPlot"
                  role="group"
                  aria-label={tr("Published annual statistics")}
                  onPointerLeave={() => setHover(null)}
                  onBlur={() => setHover(null)}
                >
                  {series.map((v, k) => (
                    <button
                      key={k}
                      aria-pressed={t === k}
                      className={
                        active && k >= active.start && k < (active.end ?? pub)
                          ? "inEra"
                          : ""
                      }
                      onPointerEnter={() => setHover(k)}
                      onFocus={() => setHover(k)}
                      title={
                        yearLabel(k) +
                        " · " +
                        format(stat, v) +
                        " " +
                        tr(statUnit(stat))
                      }
                      aria-label={tr(yearLabel(k) + " · " + format(stat, v))}
                      onClick={() => {
                        select(null);
                        pickYear(k);
                      }}
                    >
                      <span
                        style={{ height: Math.max(2, (100 * v) / max) + "%" }}
                      />
                    </button>
                  ))}
                </div>
                <div className="eraScale">
                  <span>{yearLabel(0)}</span>
                  <span>{yearLabel(Math.floor(pub / 2))}</span>
                  <span>{yearLabel(pub - 1)}</span>
                </div>
                {active && (
                  <div className="eraLegend">
                    <span>
                      {tr(
                        active.start < pub
                          ? active.name
                          : "Annual figures pending",
                      )}
                    </span>
                    <span>{yearLabel(t)}</span>
                  </div>
                )}
                {!!sectors.length && (
                  <p>
                    {tr("Leading sectors ·")}{" "}
                    {sectors
                      .slice(0, 3)
                      .map(
                        ([name, share]) =>
                          tr(name) + " " + Math.round(share * 100) + "%",
                      )
                      .join(" · ")}
                  </p>
                )}
                <Investigation
                  rep={rep}
                  g={g}
                  stat={stat}
                  t={t}
                  area={area}
                  setArea={(i) => {
                    setArea(i);
                    reveal();
                  }}
                  setStat={chooseStat}
                  setPick={(year) => {
                    select(null);
                    pickYear(year ?? pub - 1);
                    reveal();
                  }}
                  eras={eras}
                  reading={reading}
                />
              </div>
              <div className="archiveNews" key={[area, t, selected].join("-")}>
                {reading && (
                  <EraLeads
                    reading={reading}
                    pub={pub}
                    setStat={chooseStat}
                    follow={(era, year) => {
                      select(null);
                      setFollowUp({ era, year });
                      setPick(year);
                      reveal();
                    }}
                    revisit={(era) => openEra(era.name + era.start)}
                  />
                )}
                <small>
                  {tr("Press clippings ·")}{" "}
                  {tr(
                    picked ? period(picked) : "Through " + yearLabel(through),
                  )}
                </small>
                <h3>{tr("In the news")}</h3>
                {(picked || t < pub - 1) && (
                  <button className="historyReset" onClick={() => openEra("")}>
                    <RotateCcw size={12} /> {tr("All eras · latest year")}
                  </button>
                )}
                <News
                  rep={rep}
                  g={g}
                  t={t}
                  pub={pub}
                  area={area}
                  eras={eras}
                  picked={picked}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function News({
  rep,
  g,
  t,
  pub,
  area,
  eras,
  picked,
}: Pick<Props, "rep" | "g" | "t" | "pub" | "eras"> & {
  area: number;
  picked?: PublicEra;
}) {
  const first = picked?.start ?? 0;
  const last = t === pub - 1 && g.day > g.period * 365 ? pub : t;
  const inRange = (k: number) =>
    k >= first && k <= last && (!picked?.end || k < picked.end);
  const local = (i: number) => area < 0 || area === i;
  const entries = [
    ...eras
      .filter((e) => inRange(e.start))
      .map((e) => ({
        t: e.start,
        title: e.name,
        label: "National",
        detail: e.description,
      })),
    ...earlySignals(g).flatMap((s) =>
      s.changes
        .map((change, i) => ({
          t: HISTORY - s.changes.length + i,
          title: s.title,
          label: "National",
          detail: tr(
            "{0} in one year",
            (change > 0 ? "+" : "−") + Math.abs(change) + "%",
          ),
        }))
        .filter((e) => inRange(e.t)),
    ),
    ...rep.regionalEvents
      .filter((e) => local(e.area) && inRange(e.t))
      .map((e) => ({
        t: e.t,
        title: e.title,
        label: world.cities[e.area].label,
        detail: e.detail,
      })),
    ...rep.hazards
      .filter(
        (h) =>
          inRange(h.t) &&
          known(h, pub, g.day) &&
          h.sites.some((i) => local(rep.sites[i].area)),
      )
      .map((h) => ({
        t: h.t,
        title: h.name,
        label: h.kind === "theft" ? "Crime" : "Weather",
        detail: [
          ...new Set(h.sites.map((i) => world.cities[rep.sites[i].area].label)),
        ].join(" · "),
      })),
    ...rep.stories
      .filter((s) => local(rep.sites[s.site].area))
      .flatMap((s) => [
        ...(s.t < pub && inRange(s.t)
          ? [
              {
                t: s.t,
                title: s.text,
                label: world.cities[rep.sites[s.site].area].label,
                detail: "",
              },
            ]
          : []),
        ...(!s.permanent && s.endText && s.end < pub && inRange(s.end)
          ? [
              {
                t: s.end,
                title: s.endText,
                label: world.cities[rep.sites[s.site].area].label,
                detail: "",
              },
            ]
          : []),
      ]),
  ].sort((a, b) => b.t - a.t);
  return (
    <>
      {!entries.length && <p>{tr("No reports for this selection.")}</p>}
      {entries.map((e, i) => (
        <article key={i}>
          <div>
            <time>{yearLabel(e.t)}</time> {tr(e.label)}
          </div>
          <b>{tr(e.title)}</b>
          {e.detail && <p>{tr(e.detail)}</p>}
        </article>
      ))}
    </>
  );
}

function Investigation({
  rep,
  g,
  stat,
  t,
  area,
  reading,
  ...controls
}: Pick<Props, "rep" | "g" | "stat" | "t" | "eras" | "setStat" | "setPick"> & {
  area: number;
  setArea: (area: number) => void;
  reading?: Reading;
}) {
  const report = investigateEra(rep, g, stat, area, t);
  const hasForecast = !!report?.forecast;
  useEffect(() => {
    if (hasForecast && !visiting()) viewedForecast(g);
  }, [g, hasForecast]);
  const fmt = (n: number) => format(stat, n);
  const heading = (
    <h3>
      <ChartNoAxesCombined size={17} /> {tr("Analyst investigation")}
    </h3>
  );
  if (!report)
    return (
      <div className="eraStudy">
        {heading}
        <p>
          {tr(
            !g.teams[3].count
              ? "Hire an analyst to investigate this series."
              : dataDown(g)
                ? "Analysts need the data warehouse back online."
                : t < 5
                  ? "Select at least six published years for the rolling comparison."
                  : "No analyst available.",
          )}
        </p>
      </div>
    );
  const { forecast } = report;
  return (
    <div className="eraStudy">
      {heading}
      <InvestigationLeads
        {...controls}
        g={g}
        rep={rep}
        report={report}
        stat={stat}
        area={area}
        fmt={fmt}
        reading={reading}
      />
      {forecast && (
        <>
          <h3>
            {tr("Outlook for")} {yearLabel(t + 1)}
          </h3>
          <Metrics
            items={[
              [tr("Low estimate"), fmt(forecast.low)],
              [
                tr("Central estimate"),
                fmt(forecast.estimate) + " " + tr(statUnit(stat)),
              ],
              [tr("High estimate"), fmt(forecast.high)],
            ]}
          />
          <p>
            {tr("The range uses the 80th percentile of errors across")}{" "}
            {forecast.trials}{" "}
            {tr("past forecasts. New shocks can fall outside it.")}
          </p>
        </>
      )}
      <small>
        {tr(
          !report.experienced
            ? "Annual links need effective analyst skill 3."
            : !report.senior
              ? "Sustained increases are flagged at effective analyst skill 4."
              : !report.models
                ? "Research Early-warning models to forecast next year."
                : !forecast
                  ? "Too few observations or too little variation for an outlook."
                  : "Only figures through " +
                    yearLabel(t) +
                    " enter the forecast.",
        )}
      </small>
    </div>
  );
}
