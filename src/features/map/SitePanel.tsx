import { useState } from "react";
import { Plus, Minus, MapPin, X, ArrowRight } from "lucide-react";
import { Help } from "../../components/Help";
import { officeBenefits } from "../../engine/growth";
import { perilShares } from "../../engine/risk";
import { dispatch } from "../../stores/game";
import { money, rounded, decimal } from "../../lib/format";
import {
  world,
  openInterview,
  regionFactor,
  REGION_MIN,
  REGION_MAX,
  REGION_STEP,
  type Game,
} from "../../engine/model";
import {
  familyInfo,
  familyIndex,
  yearLabel,
  HISTORY,
  observedFactor,
  basisOf,
  nationalRate,
  unitsFor,
  type Family,
  type Republic,
  type Site,
} from "../../engine/republic";
import { currentRuns } from "../../engine/prevention";
import { AwarenessReport } from "./AwarenessReport";
import { initiative } from "../../engine/initiatives";
import { type Stat, type Look, known, stats } from "./statistics";
import { Reading } from "./Reading";
import { translator } from "../../lib/i18n";

const tr = translator("map");

// A settlement's (or its province's) records: what tariffs price and what happened.
export function SitePanel({
  rep,
  g,
  site,
  whole,
  setWhole,
  t,
  pub,
  stat,
  mode,
  onClose,
}: {
  rep: Republic;
  g: Game;
  site: Site;
  whole: boolean;
  setWhole: (b: boolean) => void;
  t: number;
  pub: number;
  stat: Stat;
  mode: Look["mode"];
  onClose: () => void;
}) {
  const ids = whole
    ? rep.sites.filter((s) => s.area === site.area).map((s) => s.id)
    : [site.id];
  const info = world.cities[site.area];
  const capital = site.kind === "city";
  const pop = ids.reduce((n, id) => n + rep.popAt(id, t), 0);
  const recentFrom = Math.max(0, pub - 3);
  const series = (f: number) =>
    Array.from({ length: pub }, (_, k) => {
      let n = 0,
        u = 0;
      for (const id of ids) {
        n += rep.counts[f][id][k];
        u += unitsFor(rep, f, id, k);
      }
      return u ? (1000 * n) / u : 0;
    });
  const policies = g.book.reduce(
    (n, i) => (ids.includes(g.agents[i].site) ? n + g.agents[i].count : n),
    0,
  );
  const pending =
    g.queue.filter((q) => q.site !== undefined && ids.includes(q.site)).length +
    Number(ids.includes(openInterview(g)?.claim.site ?? -1));
  const chronicle = [
    ...rep.regionalEvents
      .filter(
        (e) =>
          e.area === site.area &&
          (e.t < pub || (e.t === pub && g.day > g.period * 365)),
      )
      .map((e) => ({
        t: e.t,
        kind: "regional",
        text: e.title + " · " + e.detail,
      })),
    ...rep.stories.flatMap((st) =>
      ids.includes(st.site)
        ? [
            ...(st.t < pub ? [{ t: st.t, text: st.text, kind: st.kind }] : []),
            ...(st.endText && !st.permanent && st.end < pub
              ? [{ t: st.end, text: st.endText, kind: st.kind }]
              : []),
          ]
        : [],
    ),
    ...rep.hazards
      .filter(
        (h) => known(h, pub, g.day) && h.sites.some((id) => ids.includes(id)),
      )
      .map((h) => {
        const homes = h.sites.reduce(
          (n, id, i) => (ids.includes(id) ? n + h.homes[i] : n),
          0,
        );
        return {
          t: h.t,
          kind: h.kind,
          text:
            (h.kind === "theft"
              ? "Theft wave across " + world.cities[h.area].label
              : h.name) +
            " · " +
            rounded(homes) +
            (h.kind === "theft"
              ? " extra thefts"
              : h.kind === "storm"
                ? " homes damaged"
                : h.kind === "fire"
                  ? " homes burnt"
                  : " homes flooded"),
        };
      }),
  ].sort((a, b) => b.t - a.t);
  return (
    <aside className="sitePanel">
      <button className="close" onClick={onClose} aria-label={tr("Close")}>
        <X />
      </button>
      <h2>
        <MapPin size={19} /> {whole ? tr(info.label) : site.name}
        {tr(g.office === site.id && !whole ? " · HQ" : "")}
      </h2>
      <p>
        {tr(
          whole
            ? "Province · " + ids.length + " settlements"
            : (capital
                ? "Provincial capital"
                : site.kind === "town"
                  ? "Town"
                  : "Village") +
                " · " +
                info.label,
        )}{" "}
        {(whole || stat !== "population") && (
          <>
            {" "}
            · {rounded(pop)} {tr("residents in")} {yearLabel(t)}
          </>
        )}
      </p>
      {!whole && (
        <div className="siteReading">
          <Reading rep={rep} site={site} stat={stat} t={t} mode={mode} />
        </div>
      )}
      <div className="scope" role="tablist">
        <button className={!whole ? "on" : ""} onClick={() => setWhole(false)}>
          {site.name}
        </button>
        <button className={whole ? "on" : ""} onClick={() => setWhole(true)}>
          {tr("{0} province", info.name)}
        </button>
      </div>
      <AwarenessReport g={g} rep={rep} t={t} area={site.area} />
      {(whole || capital) &&
        currentRuns(g)
          .filter((r) => r.area < 0 || r.area === site.area)
          .map((r) => (
            <p key={r.id} className="preventionDot">
              {tr(r.finished ? "Fading" : "Active")} ·{" "}
              {tr(initiative[r.key].name)} ·{" "}
              {Math.round((100 * r.strength) / r.peak)}
              {tr("% of peak")}
            </p>
          ))}
      {capital && (
        <section className="office">
          <p>
            {tr(officeBenefits[site.area])}
            <Help label={tr(info.label)}>{tr(info.info)}</Help>
          </p>
          <div>
            <span>
              {tr("Talent")} <strong>{info.talent} / 5</strong>
            </span>
            <span>
              {tr("Annual rent")}{" "}
              <strong>{money(g.p["office" + site.area] * g.p.rent)}</strong>
            </span>
            {g.office >= 0 && (
              <span>
                {tr("Policies here")} <strong>{rounded(policies)}</strong>
              </span>
            )}
          </div>
          {g.office === -1 && (
            <button
              className="primary"
              disabled={g.cash < g.p["office" + site.area]}
              onClick={() => dispatch({ kind: "office", city: site.area })}
            >
              {tr("Open office ·")} {money(g.p["office" + site.area])}
              <ArrowRight size={17} />
            </button>
          )}
        </section>
      )}
      {!capital && g.office >= 0 && (
        <p className="book">
          {rounded(policies)} {tr("policies in force ·")} {pending}{" "}
          {tr("open claims")}
        </p>
      )}
      <details className="regionPrices">
        <summary>{tr("Starting risk and demand")}</summary>
        <p className="hint">
          {tr(
            "Estimates from 1995–2024. Frequency and repair or replacement costs are relative to national levels. Demand shows how local risk changes new sales at the same price.",
          )}
        </p>
        <table className="tariff">
          <thead>
            <tr>
              <th>{tr("Product")}</th>
              <th>{tr("Frequency")}</th>
              <th>{tr("Cost")}</th>
              <th>{tr("Demand")}</th>
            </tr>
          </thead>
          <tbody>
            {world.lines.map((line, l) => {
              let population = 0,
                frequency = 0,
                cost = 0,
                demand = 0;
              for (const id of ids) {
                const local = rep.local[id][l],
                  pop = rep.sites[id].pop;
                population += pop;
                demand += pop * local.demand;
                local.history.forEach((factor, k) => {
                  const n = pop * factor * perilShares[l][k];
                  frequency += n;
                  cost += n * local.severity[k];
                });
              }
              return (
                <tr key={line}>
                  <td>{tr(line)}</td>
                  <td>{decimal(frequency / population, 2)}×</td>
                  <td>{decimal(cost / frequency, 2)}×</td>
                  <td>{decimal(demand / population, 2)}×</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
      <h3>
        {tr("Tariffs vs recent years")}
        <Help label={tr("location factors")}>
          {tr(
            "Tariffs charge a location factor from this record, weighted to recent years. The last three years show where it lags. 1.00× is the national average.",
          )}
          {tr(
            g.office >= 0 &&
              " Your price sets a factor for all of " +
                info.label +
                ". It applies to new policies and renewals; rivals keep their national rates.",
          )}
        </Help>
      </h3>
      <table className="tariff">
        <thead>
          <tr>
            <th>{tr("Product")}</th>
            <th>{tr("Priced")}</th>
            <th>
              {yearLabel(recentFrom)}–{tr(String(yearLabel(pub - 1)).slice(2))}
            </th>
            {g.office >= 0 && <th>{tr("Your price")}</th>}
          </tr>
        </thead>
        <tbody>
          {world.lines.map((line, l) => {
            const priced = basisOf(rep, ids, l),
              recent = observedFactor(rep, ids, l, recentFrom, pub - 1),
              gap = recent / priced;
            return (
              <tr key={line}>
                <td>{tr(line)}</td>
                <td>{decimal(priced, 2)}×</td>
                <td className={gap > 1.12 ? "bad" : gap < 0.88 ? "good" : ""}>
                  {decimal(recent, 2)}×{" "}
                  {tr(gap > 1.12 ? "▲" : gap < 0.88 ? "▼" : "")}
                </td>
                {g.office >= 0 && (
                  <td>
                    <RegionPrice g={g} line={l} area={site.area} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <h3>
        {tr("Records")} {yearLabel(0)}–{yearLabel(pub - 1)}
      </h3>
      <div className="records">
        {stats.map(({ id: f, unlock }) => {
          if (f === "population" || g.teams[3].count < unlock) return null;
          const i = familyIndex[f],
            data = series(i),
            national = Array.from({ length: pub }, (_, k) =>
              nationalRate(rep, i, k),
            ),
            avg =
              data.slice(Math.max(0, pub - 30)).reduce((a, b) => a + b, 0) /
              Math.min(30, pub);
          return (
            <Spark
              key={f}
              f={f}
              data={data}
              national={national}
              avg={avg}
              t={t}
              active={stat === f}
            />
          );
        })}
      </div>
      <h3>{tr("Chronicle")}</h3>
      {chronicle.length ? (
        <ul className="chronicle">
          {chronicle.slice(0, 14).map((c, i) => (
            <li key={i} className={c.kind}>
              <b>{yearLabel(c.t)}</b> {tr(c.text)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">
          {tr("No floods, storms or local events on record.")}
        </p>
      )}
    </aside>
  );
}

// A product's price factor for one province, in 5% steps.
function RegionPrice({
  g,
  line,
  area,
}: {
  g: Game;
  line: number;
  area: number;
}) {
  const x = g.products[line];
  if (!x)
    return (
      <span
        className="regionPrice off"
        title={tr(world.lines[line] + " is not on sale")}
      >
        —
      </span>
    );
  const f = regionFactor(x, area),
    pct = Math.round((f - 1) * 100),
    label = world.lines[line] + " price in " + world.cities[area].label,
    set = (v: number) => dispatch({ kind: "region", line, area, value: v });
  return (
    <span
      className={"regionPrice" + (pct > 0 ? " up" : pct < 0 ? " down" : "")}
    >
      <button
        type="button"
        aria-label={tr("Lower " + label)}
        disabled={f <= REGION_MIN + 1e-9}
        onClick={() => set(f - REGION_STEP)}
      >
        <Minus size={12} />
      </button>
      <output aria-label={tr(label)}>
        {tr(pct > 0 ? "+" + pct : pct < 0 ? "−" + -pct : "±0")}%
      </output>
      <button
        type="button"
        aria-label={tr("Raise " + label)}
        disabled={f >= REGION_MAX - 1e-9}
        onClick={() => set(f + REGION_STEP)}
      >
        <Plus size={12} />
      </button>
    </span>
  );
}

// One statistic's history: the settlement's rate, its 30-year average and the year on the map.
function Spark({
  f,
  data,
  national,
  avg,
  t,
  active,
}: {
  f: Family;
  data: number[];
  national: number[];
  avg: number;
  t: number;
  active: boolean;
}) {
  const [over, setOver] = useState(-1);
  const W = 150,
    H = 30,
    n = data.length;
  const max = Math.max(...data, ...national, avg) * 1.1 || 1;
  const x = (k: number) => (n > 1 ? (k / (n - 1)) * W : 0),
    y = (v: number) => H - (v / max) * H;
  const k = over >= 0 ? over : t;
  const line = data
    .map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1))
    .join(" ");
  const nat = national
    .map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1))
    .join(" ");
  return (
    <div className={"spark" + (active ? " active" : "")}>
      <span>{tr(familyInfo[f].short)}</span>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setOver(
            Math.max(
              0,
              Math.min(
                n - 1,
                Math.round(((e.clientX - r.left) / r.width) * (n - 1)),
              ),
            ),
          );
        }}
        onPointerLeave={() => setOver(-1)}
        role="img"
        aria-label={tr(familyInfo[f].label) + " " + tr(familyInfo[f].unit)}
      >
        <path d={nat} className="nat" />
        <line x1={0} x2={W} y1={y(avg)} y2={y(avg)} className="avg" />
        {n > HISTORY && (
          <line
            x1={x(HISTORY - 0.5)}
            x2={x(HISTORY - 0.5)}
            y1={0}
            y2={H}
            className="play"
          />
        )}
        <path d={line} className="own" />
        <line x1={x(k)} x2={x(k)} y1={0} y2={H} className="cursor" />
        <circle cx={x(k)} cy={y(data[k] ?? 0)} r={2.6} />
      </svg>
      <b>
        {decimal(data[k] ?? 0, 1)}
        <small>{yearLabel(k)}</small>
      </b>
    </div>
  );
}
