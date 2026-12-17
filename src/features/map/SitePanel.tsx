import { useState } from "react";
import { Plus, Minus, MapPin, X, ArrowRight } from "lucide-react";
import { Help } from "../../components/Help";
import { officeBenefits } from "../../engine/growth";
import { perilShares } from "../../engine/risk";
import { dispatch } from "../../stores/game";
import { money, rounded } from "../../lib/format";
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
  const ids = whole ? rep.sites.filter((s) => s.area === site.area).map((s) => s.id) : [site.id];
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
  const policies = g.book.reduce((n, i) => (ids.includes(g.agents[i].site) ? n + g.agents[i].count : n), 0);
  const pending = g.queue.filter((q) => q.site !== undefined && ids.includes(q.site)).length
    + Number(ids.includes(openInterview(g)?.claim.site ?? -1));
  const chronicle = [
    ...rep.regionalEvents
      .filter(e => e.area === site.area && (e.t < pub || (e.t === pub && g.day > g.period * 365)))
      .map(e => ({ t: e.t, kind: "regional", text: e.title + " · " + e.detail })),
    ...rep.stories.flatMap((st) =>
      ids.includes(st.site)
        ? [
            ...(st.t < pub ? [{ t: st.t, text: st.text, kind: st.kind }] : []),
            ...(st.endText && !st.permanent && st.end < pub ? [{ t: st.end, text: st.endText, kind: st.kind }] : []),
          ]
        : [],
    ),
    ...rep.hazards
      .filter((h) => known(h, pub, g.day) && h.sites.some((id) => ids.includes(id)))
      .map((h) => {
        const homes = h.sites.reduce((n, id, i) => (ids.includes(id) ? n + h.homes[i] : n), 0);
        return {
          t: h.t,
          kind: h.kind,
          text:
            (h.kind === "theft" ? "Theft wave across " + world.cities[h.area].label : h.name) +
            " · " + rounded(homes) + (h.kind === "theft" ? " extra thefts" : h.kind === "storm" ? " homes damaged" : h.kind === "fire" ? " homes burnt" : " homes flooded"),
        };
      }),
  ].sort((a, b) => b.t - a.t);
  return (
    <aside className="sitePanel">
      <button className="close" onClick={onClose} aria-label="Close">
        <X />
      </button>
      <h2>
        <MapPin size={19} /> {whole ? info.label : site.name}
        {g.office === site.id && !whole ? " · HQ" : ""}
      </h2>
      <p>
        {whole
          ? "Province · " + ids.length + " settlements"
          : (capital ? "Provincial capital" : site.kind === "town" ? "Town" : "Village") + " · " + info.label}{" "}
       {(whole || stat !== "population") && <> · {rounded(pop)} residents in {yearLabel(t)}</>}
      </p>
      {!whole && <div className="siteReading"><Reading rep={rep} site={site} stat={stat} t={t} mode={mode} /></div>}
      <div className="scope" role="tablist">
        <button className={!whole ? "on" : ""} onClick={() => setWhole(false)}>
          {site.name}
        </button>
        <button className={whole ? "on" : ""} onClick={() => setWhole(true)}>
          {info.name} province
        </button>
      </div>
      <AwarenessReport g={g} rep={rep} t={t} area={site.area} />
      {(whole || capital) && currentRuns(g)
        .filter(r => r.area < 0 || r.area === site.area)
        .map(r => (
          <p key={r.id} className="preventionDot">
            {r.finished ? "Fading" : "Active"} · {initiative[r.key].name} · {Math.round(100 * r.strength / r.peak)}% of peak
          </p>
        ))}
      {capital && (
        <section className="office">
          <p>{officeBenefits[site.area]}<Help label={info.label}>{info.info}</Help></p>
          <div>
            <span>
              Talent <strong>{info.talent} / 5</strong>
            </span>
            <span>
              Annual rent <strong>{money(g.p["office" + site.area] * g.p.rent)}</strong>
            </span>
            {g.office >= 0 && (
              <span>
                Policies here <strong>{rounded(policies)}</strong>
              </span>
            )}
          </div>
          {g.office === -1 && (
            <button
              className="primary"
              disabled={g.cash < g.p["office" + site.area]}
              onClick={() => dispatch({ kind: "office", city: site.area })}
            >
              Open office · {money(g.p["office" + site.area])}
              <ArrowRight size={17} />
            </button>
          )}
        </section>
      )}
      {!capital && g.office >= 0 && (
        <p className="book">
          {rounded(policies)} policies in force · {pending} open claims
        </p>
      )}
      <details className="regionPrices">
        <summary>Starting risk and demand</summary>
        <p className="hint">
          Estimates from 1995–2024. Frequency and repair or replacement costs are relative to national levels.
          Demand shows how local risk changes new sales at the same price.
        </p>
        <table className="tariff">
          <thead><tr><th>Product</th><th>Frequency</th><th>Cost</th><th>Demand</th></tr></thead>
          <tbody>
            {world.lines.map((line, l) => {
              let population = 0, frequency = 0, cost = 0, demand = 0;
              for (const id of ids) {
                const local = rep.local[id][l], pop = rep.sites[id].pop;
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
                  <td>{line}</td>
                  <td>{(frequency / population).toFixed(2)}×</td>
                  <td>{(cost / frequency).toFixed(2)}×</td>
                  <td>{(demand / population).toFixed(2)}×</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
      <h3>Tariffs vs recent years<Help label="location factors">
        Tariffs charge a location factor from this record, weighted to recent years. The last three years show where it
        lags. 1.00× is the national average.
        {g.office >= 0 &&
          " Your price sets a factor for all of " +
            info.label +
            ". It applies to new policies and renewals; rivals keep their national rates."}
      </Help></h3>
      <table className="tariff">
        <thead>
          <tr>
            <th>Product</th>
            <th>Priced</th>
            <th>{yearLabel(recentFrom)}–{String(yearLabel(pub - 1)).slice(2)}</th>
            {g.office >= 0 && <th>Your price</th>}
          </tr>
        </thead>
        <tbody>
          {world.lines.map((line, l) => {
            const priced = basisOf(rep, ids, l),
              recent = observedFactor(rep, ids, l, recentFrom, pub - 1),
              gap = recent / priced;
            return (
              <tr key={line}>
                <td>{line}</td>
                <td>{priced.toFixed(2)}×</td>
                <td className={gap > 1.12 ? "bad" : gap < 0.88 ? "good" : ""}>
                  {recent.toFixed(2)}× {gap > 1.12 ? "▲" : gap < 0.88 ? "▼" : ""}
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
      <h3>Records {yearLabel(0)}–{yearLabel(pub - 1)}</h3>
      <div className="records">
        {stats.map(({ id: f, unlock }) => {
          if (f === "population" || g.teams[3].count < unlock) return null;
          const i = familyIndex[f],
            data = series(i),
            national = Array.from({ length: pub }, (_, k) => nationalRate(rep, i, k)),
            avg = data.slice(Math.max(0, pub - 30)).reduce((a, b) => a + b, 0) / Math.min(30, pub);
          return <Spark key={f} f={f} data={data} national={national} avg={avg} t={t} active={stat === f} />;
        })}
      </div>
      <h3>Chronicle</h3>
      {chronicle.length ? (
        <ul className="chronicle">
          {chronicle.slice(0, 14).map((c, i) => (
            <li key={i} className={c.kind}>
              <b>{yearLabel(c.t)}</b> {c.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">No floods, storms or local events on record.</p>
      )}
    </aside>
  );
}

// A product's price factor for one province, in 5% steps.
function RegionPrice({ g, line, area }: { g: Game; line: number; area: number }) {
  const x = g.products[line];
  if (!x)
    return (
      <span className="regionPrice off" title={world.lines[line] + " is not on sale"}>
        —
      </span>
    );
  const f = regionFactor(x, area),
    pct = Math.round((f - 1) * 100),
    label = world.lines[line] + " price in " + world.cities[area].label,
    set = (v: number) => dispatch({ kind: "region", line, area, value: v });
  return (
    <span className={"regionPrice" + (pct > 0 ? " up" : pct < 0 ? " down" : "")}>
      <button
        type="button"
        aria-label={"Lower " + label}
        disabled={f <= REGION_MIN + 1e-9}
        onClick={() => set(f - REGION_STEP)}
      >
        <Minus size={12} />
      </button>
      <output aria-label={label}>{pct > 0 ? "+" + pct : pct < 0 ? "−" + -pct : "±0"}%</output>
      <button
        type="button"
        aria-label={"Raise " + label}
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
  const line = data.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
  const nat = national.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
  return (
    <div className={"spark" + (active ? " active" : "")}>
      <span>{familyInfo[f].short}</span>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setOver(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
        }}
        onPointerLeave={() => setOver(-1)}
        role="img"
        aria-label={familyInfo[f].label + " " + familyInfo[f].unit}
      >
        <path d={nat} className="nat" />
        <line x1={0} x2={W} y1={y(avg)} y2={y(avg)} className="avg" />
        {n > HISTORY && <line x1={x(HISTORY - 0.5)} x2={x(HISTORY - 0.5)} y1={0} y2={H} className="play" />}
        <path d={line} className="own" />
        <line x1={x(k)} x2={x(k)} y1={0} y2={H} className="cursor" />
        <circle cx={x(k)} cy={y(data[k] ?? 0)} r={2.6} />
      </svg>
      <b>
        {(data[k] ?? 0).toFixed(1)}
        <small>{yearLabel(k)}</small>
      </b>
    </div>
  );
}
