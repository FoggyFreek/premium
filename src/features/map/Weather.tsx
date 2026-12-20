import { useMapSetting } from "./mapSettings";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Megaphone,
  PanelLeft,
  PanelRight,
  Snowflake,
  Sun,
  Waves,
  Wind,
  X,
} from "lucide-react";
import { provinceRings } from "../../engine/geo";
import { world, type Game } from "../../engine/model";
import {
  provinceWeather,
  weatherForecast,
  type Watch,
} from "../../engine/weather";
import { republic } from "../../engine/republic";
import { temperatureRisk, type Temperature } from "../../engine/temperature";
import { budgets, initiative } from "../../engine/initiatives";
import {
  catalogueEstimate,
  endDay,
  quotePlan,
  weatherPlan,
  weatherExposure,
} from "../../engine/prevention";
import { date, decimal, grouped, money, pct, rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";
import { changeSpeed, dispatch, go } from "../../stores/game";
import { Screen } from "../../lib/screens";

const tr = translator("map");
const skies = {
  Sunny: Sun,
  Hot: Sun,
  Cloudy: Cloud,
  Rain: CloudRain,
  Snow: CloudSnow,
  Frost: Snowflake,
  Windy: Wind,
};
const degrees = (value: number) => rounded(value) + "°";
const icons = {
  storm: CloudLightning,
  flood: Waves,
  cold: Snowflake,
  heat: Sun,
};
const colors = {
  storm: "#ac3516",
  flood: "#0b568e",
  cold: "#1b639a",
  heat: "#ad460f",
};
const provinceLabels = [
  [610, 547],
  [810, 140],
  [430, 108],
  [306, 403],
];
const label = (w: Watch) =>
  w.kind === "flood" ? tr("{0} flood watch", w.name) : tr(w.name);
const shortDate = (day: number) => date(day - 1).replace(/ \d{4}$/, "");
const range = (start: number, end: number) =>
  start === end
    ? shortDate(start)
    : tr("{0} – {1}", shortDate(start), shortDate(end));

export function useWeather(g: Game) {
  const [visible, enable] = useMapSetting(g, "weather"),
    [expanded, expand] = useState(true),
    [pick, select] = useState(0),
    [chosen, choose] = useState(0),
    [province, setArea] = useState(-1);
  const available = g.office >= 0 && !g.ending;
  const watches = useMemo(
    () => (available ? weatherForecast(g) : []),
    [g, g.seed, g.day, g.p.years, available],
  );
  const last = Math.min(g.day + 7, g.p.years * 365);
  const week = useMemo(
    () =>
      visible && available
        ? Array.from({ length: last - g.day }, (_, i) =>
            provinceWeather(republic(g.seed), g.day + i + 1, watches),
          )
        : [],
    [visible, available, last, g.day, g.seed, watches],
  );
  const day =
    pick > g.day && pick <= last ? pick : (watches[0]?.from ?? g.day + 1);
  const today = watches.filter((w) => w.from <= day && w.to >= day);
  const area = province >= 0 ? province : (watches[0]?.areas[0] ?? g.office);
  const local = today.filter((w) => w.areas.includes(area));
  const watch = local.find((w) => w.id === chosen) ?? local[0];
  function showWarning(w: Watch) {
    choose(w.id);
    if (!w.areas.includes(area)) setArea(w.areas[0]);
  }
  function toggle(on: boolean) {
    enable(on);
    if (on) {
      select(0);
      choose(0);
      setArea(-1);
      expand(true);
      changeSpeed(0);
    }
  }
  return {
    available,
    visible: available && visible,
    expanded,
    expand,
    toggle,
    watches,
    today,
    watch,
    day,
    select,
    choose,
    area,
    setArea,
    week,
    showWarning,
  };
}
type Forecast = ReturnType<typeof useWeather>;

export function WeatherLayer({
  forecast: f,
  closeOthers,
}: {
  forecast: Forecast;
  closeOthers: () => void;
}) {
  if (!f.visible || !f.week.length) return null;
  return (
    <>
      {f.week[0].map(({ temperature, condition }, area) => {
        const Icon = skies[condition],
          [x, y] = provinceLabels[area];
        const name = tr(world.cities[area].label);
        return (
          <button
            key={area}
            className="wx-reading"
            style={{
              left: `calc(${x}px * var(--s))`,
              top: `calc(${y}px * var(--s))`,
            }}
            aria-pressed={f.area === area}
            title={tr(
              "Today in {0} · {1} · {2} °C",
              name,
              tr(condition),
              rounded(temperature),
            )}
            onClick={() => {
              closeOthers();
              f.setArea(area);
              f.expand(true);
            }}
          >
            <Icon size={20} aria-hidden="true" />
            <span>
              {name}
              <strong>{degrees(temperature)}C</strong>
            </span>
          </button>
        );
      })}
      {f.watch && <WarningLayer forecast={f} />}
    </>
  );
}

function WarningLayer({ forecast: f }: { forecast: Forecast }) {
  const w = f.watch;
  const color = colors[w.kind],
    Icon = icons[w.kind];
  const path = w.path?.join(" ");
  const middle = w.path?.[Math.floor(w.path.length / 2)];
  const [x, y] =
    w.kind === "storm" && w.path
      ? w.path[0].map((p, i) =>
          Math.max(
            60,
            Math.min(i ? 740 : 1140, p * 0.42 + w.path![1][i] * 0.58),
          ),
        )
      : (middle ?? provinceLabels[f.area]);
  return (
    <>
      <svg className="wx-world" viewBox="0 0 1200 800" aria-hidden="true">
        <defs>
          <pattern
            id="wxHatch"
            width="13"
            height="13"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(32)"
          >
            <rect width="13" height="13" fill={color} opacity=".14" />
            <path d="M0 0V13" stroke={color} strokeWidth="3" opacity=".57" />
          </pattern>
          <marker
            id="wxArrow"
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3"
            orient="auto"
          >
            <path d="M0 0L6 3L0 6Z" fill={color} />
          </marker>
        </defs>
        {path && w.width ? (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline
              points={path}
              stroke="url(#wxHatch)"
              strokeWidth={2 * w.width}
            />
            <polyline points={path} stroke="#fff3da" strokeWidth="6" />
            <polyline
              points={path}
              stroke={color}
              strokeWidth="3.5"
              strokeDasharray="13 7"
              markerEnd={w.kind === "storm" ? "url(#wxArrow)" : undefined}
            />
          </g>
        ) : (
          w.areas.map((i) => (
            <polygon
              key={i}
              points={provinceRings[i].join(" ")}
              fill="url(#wxHatch)"
              stroke={color}
              strokeWidth="2.5"
              strokeDasharray="9 6"
            />
          ))
        )}
        <polygon
          points={provinceRings[f.area].join(" ")}
          fill="none"
          stroke="#222e41"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      </svg>
      {path && (
        <div
          className="wx-pin"
          style={{
            left: `calc(${x}px * var(--s))`,
            top: `calc(${y}px * var(--s))`,
          }}
        >
          <Icon size={18} />
          {label(w)}
        </div>
      )}
    </>
  );
}

function outlook(g: Game, w: Watch) {
  switch (w.kind) {
    case "storm":
      return tr(
        "Possible storm path. If it hits, claims risk rises for {0} days.",
        Math.round(g.p.stormDays),
      );
    case "flood":
      return tr(
        "Possible flooding along the river. Claims risk may rise for {0} days.",
        Math.round(g.p.floodDays),
      );
  }
}

function RiskNote({ reading }: { reading: Temperature }) {
  const risk = temperatureRisk(reading);
  if (!risk) return null;
  return (
    <p className="wx-note">
      {risk.kind === "cold"
        ? tr(
            "Frozen pipes raise water damage risk for buildings and contents to {0}× normal.",
            decimal(risk.lift, 1),
          )
        : tr(
            "Heat raises building fire risk to {0}× normal.",
            decimal(risk.lift, 1),
          )}
    </p>
  );
}

function WeatherCampaign({
  g,
  w,
  area,
  review,
  edit,
}: {
  g: Game;
  w: Watch;
  area: number;
  review: boolean;
  edit: (on: boolean) => void;
}) {
  const [rapid, setRapid] = useState(true),
    [budget, setBudget] = useState(1);
  const plan = weatherPlan(g, w, area, rapid, budget),
    x = initiative[plan.key];
  const booked =
    !review &&
    g.prevention.find(
      (r) =>
        r.area === area &&
        ((r.watch === w.id && (!r.stopped || r.launched)) ||
          (!rapid &&
            !r.finished &&
            r.key === plan.key &&
            r.start <= w.to &&
            r.end >= w.from)),
    );
  if (booked)
    return (
      <div className="wx-plan">
        <div className="wx-row">
          <CheckCircle2 size={16} />
          {tr(initiative[booked.key].name)}
          <b>
            {tr(
              booked.stopped
                ? "Cancelled"
                : booked.finished
                  ? "Completed"
                  : booked.launched
                    ? "Active"
                    : "Scheduled",
            )}
          </b>
        </div>
        <button className="wx-action" onClick={() => go(Screen.Campaigns)}>
          {tr("Manage campaigns")}
          <ArrowRight size={15} />
        </button>
      </div>
    );
  if (!review) {
    const q = catalogueEstimate(g, plan);
    return (
      <div className="wx-plan">
        <div className="wx-row">
          <Megaphone size={16} />
          {tr(x.name)}
          <b>{money(q.total)}</b>
        </div>
        <button
          className="wx-action"
          onClick={() => {
            changeSpeed(0);
            edit(true);
          }}
        >
          {tr("Review campaign")}
          <ArrowRight size={15} />
        </button>
      </div>
    );
  }
  const q = quotePlan(g, plan);
  return (
    <>
      <div className="wx-caption">
        {tr(world.cities[area].label)} · {label(w)}
      </div>
      <h2>{tr(x.name)}</h2>
      {w.kind !== "heat" && (
        <div className="wx-choices">
          {[true, false].map((short) => (
            <button
              key={String(short)}
              aria-pressed={rapid === short}
              onClick={() => setRapid(short)}
            >
              {tr(short ? "3 days" : "2 weeks")}
            </button>
          ))}
        </div>
      )}
      <p>{tr(x.info)}</p>
      <p>
        {tr(
          rapid
            ? "Full strength from day one. Ends after three days."
            : "Protection grows for two weeks and then fades.",
        )}
      </p>
      <label className="wx-select">
        {tr("Budget")}
        <select value={budget} onChange={(e) => setBudget(+e.target.value)}>
          {budgets.map((n, i) => (
            <option value={i} key={i}>
              {tr(n)}
            </option>
          ))}
        </select>
      </label>
      <div className="wx-caption">
        {tr("Public audience · {0} residents", grouped(q.count))}
      </div>
      {rapid && (
        <p>
          {tr("Estimated reduction at launch")} ·{" "}
          {[
            x.freq
              ? tr("frequency {0}", pct(Math.min(40, x.freq * q.peak)))
              : "",
            x.sev ? tr("severity {0}", pct(Math.min(35, x.sev * q.peak))) : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {q.fatigue < 1 && (
        <p>
          {tr("Repeat outreach · {0} of usual reach", pct(q.fatigue * 100))}
        </p>
      )}
      <div className="wx-row">
        <CalendarDays size={15} />
        {range(plan.start, endDay(plan))}
        <b>{money(q.total)}</b>
      </div>
      {q.error && <p role="alert">{tr(q.error)}</p>}
      <button
        className="wx-action"
        disabled={!!q.error || !!g.ending}
        onClick={() => {
          dispatch({ kind: "prevent", plan });
          edit(false);
        }}
      >
        <Check size={16} />
        {tr("Schedule campaign")}
      </button>
      <button className="wx-cancel" onClick={() => edit(false)}>
        {tr("Back to forecast")}
      </button>
    </>
  );
}

function Details({
  g,
  f,
  review,
  edit,
}: {
  g: Game;
  f: Forecast;
  review: boolean;
  edit: (on: boolean) => void;
}) {
  const w = f.watch;
  const rows = weatherExposure(g, w.kind);
  const total = (area: number) => rows[area].reduce((s, n) => s + n, 0);
  return (
    <>
      {!review && (
        <>
          <div className="wx-summary" aria-live="polite">
            <div className="wx-row">
              <h2>{label(w)}</h2>
              <b>{range(w.from, w.to)}</b>
            </div>
            {(w.kind === "storm" || w.kind === "flood") && (
              <p>{outlook(g, w)}</p>
            )}
          </div>
          <div className="wx-caption">
            {tr(
              total(f.area) === 1 ? "{0} policy" : "{0} policies",
              grouped(total(f.area)),
            )}
          </div>
          <div className="wx-split">
            {rows[f.area].map((n, l) => (
              <span key={l}>
                {tr(world.lines[l])} <b>{grouped(n)}</b>
              </span>
            ))}
          </div>
          {!total(f.area) && (
            <p>
              {tr(
                "No matching cover here. Public alerts still reach residents.",
              )}
            </p>
          )}
        </>
      )}
      <WeatherCampaign
        key={w.id + "-" + f.area}
        g={g}
        w={w}
        area={f.area}
        review={review}
        edit={edit}
      />
    </>
  );
}

export function WeatherControls({
  g,
  forecast: f,
  busy,
  closeOthers,
}: {
  g: Game;
  forecast: Forecast;
  busy: boolean;
  closeOthers: () => void;
}) {
  const [left, flip] = useState(false),
    [reviewKey, setReview] = useState("");
  const key = [g.day, f.area, f.watch?.id].join("-");
  const review = reviewKey === key && !!f.watch;
  const edit = (on: boolean) => setReview(on ? key : "");
  const Icon = f.watch ? icons[f.watch.kind] : CloudSun;
  const shown = f.visible && !busy;
  useEffect(() => {
    setReview("");
  }, [shown, f.expanded, key]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (
        e.key !== "Escape" ||
        !shown ||
        document.querySelector(".historyArchive,dialog[open]")
      )
        return;
      if (review) edit(false);
      else if (f.expanded) f.expand(false);
      else f.toggle(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  });
  if (!f.available) return null;
  const selected = f.week[f.day - g.day - 1]?.[f.area];
  return (
    <>
      <button
        className="dark wx-button"
        aria-pressed={f.visible}
        title={tr("Toggle weather overlay")}
        onClick={() => {
          closeOthers();
          f.toggle(!shown);
        }}
      >
        <Icon size={18} />
        {tr("Weather")}
        {!!f.watches.length && <b>{f.watches.length}</b>}
      </button>
      {shown && (
        <section
          className={
            "wx-card" +
            (left ? " wx-left" : "") +
            (f.expanded ? "" : " wx-mini")
          }
          aria-label={tr("Weather forecast")}
        >
          <div className="wx-heading">
            <button
              className="wx-title"
              onClick={() => f.expand(!f.expanded)}
              aria-expanded={f.expanded}
            >
              <Icon size={19} />
              {!f.expanded && f.watch ? label(f.watch) : tr("7-day forecast")}
              {f.expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {f.expanded && (
              <button title={tr("Move panel")} onClick={() => flip(!left)}>
                {left ? <PanelRight size={16} /> : <PanelLeft size={16} />}
              </button>
            )}
            <button title={tr("Hide weather")} onClick={() => f.toggle(false)}>
              <X size={17} />
            </button>
          </div>
          {f.expanded && (
            <div className="wx-body">
              {!review && selected && (
                <>
                  <label className="wx-select wx-province">
                    <select
                      aria-label={tr("Province")}
                      value={f.area}
                      onChange={(e) => f.setArea(+e.target.value)}
                    >
                      {world.cities.map((city, area) => (
                        <option key={area} value={area}>
                          {tr(city.label)}
                          {f.today.some((w) => w.areas.includes(area))
                            ? " ⚠"
                            : ""}
                        </option>
                      ))}
                    </select>
                    <span>{tr("High / low")} °C</span>
                  </label>
                  <div
                    className="wx-days"
                    role="group"
                    aria-label={tr("Forecast dates")}
                  >
                    {f.week.map((rows, i) => {
                      const day = g.day + 1 + i,
                        { low, high, condition } = rows[f.area],
                        items = f.watches.filter(
                          (w) =>
                            w.from <= day &&
                            w.to >= day &&
                            w.areas.includes(f.area),
                        ),
                        Glyph = items.length
                          ? icons[items[0].kind]
                          : skies[condition];
                      const hint =
                        date(day - 1) +
                        " · " +
                        tr(condition) +
                        " · " +
                        tr(
                          "High {0} °C, low {1} °C",
                          rounded(high),
                          rounded(low),
                        ) +
                        " · " +
                        (items.map(label).join(", ") || tr("No warning"));
                      return (
                        <button
                          key={day}
                          title={hint}
                          aria-label={hint}
                          aria-pressed={day === f.day}
                          className={items.length ? "wx-risk" : ""}
                          onClick={() => f.select(day)}
                        >
                          {shortDate(day).split(" ")[0]}
                          <Glyph size={17} />
                          <strong>{degrees(high)}</strong>
                          <span>{degrees(low)}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="wx-row wx-date">
                    {shortDate(f.day)} · {tr(selected.condition)}
                    <b>
                      {degrees(selected.high)} / {degrees(selected.low)}C
                    </b>
                  </div>
                  <RiskNote reading={selected} />
                  {f.today.length > 1 && f.watch && (
                    <label className="wx-select">
                      {tr("Warning")}
                      <select
                        value={f.watch.id}
                        onChange={(e) =>
                          f.showWarning(
                            f.today.find((w) => w.id === +e.target.value)!,
                          )
                        }
                      >
                        {f.today.map((w) => (
                          <option key={w.id} value={w.id}>
                            {label(w)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}
              {f.watch ? (
                <Details g={g} f={f} review={review} edit={edit} />
              ) : (
                <div className="wx-summary">
                  <h2>{tr("No warning")}</h2>
                  {f.today.length > 0 && (
                    <button
                      className="wx-other"
                      onClick={() => f.showWarning(f.today[0])}
                    >
                      {tr("Elsewhere · {0}", label(f.today[0]))}{" "}
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              )}
              {!review && (
                <p className="wx-today">
                  {tr("Map readings · Today, {0}", shortDate(g.day + 1))}
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
