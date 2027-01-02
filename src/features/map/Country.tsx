import { useMapSetting } from "./mapSettings";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Application } from "@pixi/react";
import type { Application as PixiApplication } from "pixi.js";
import {
  Layers,
  UsersRound,
  ChevronDown,
  Plus,
  Minus,
  Scan,
  Building2,
  HardHat,
  Store,
  Landmark,
  Star,
  LockKeyhole,
  Check,
  ArrowRight,
  CalendarDays,
} from "lucide-react";
import { usePhone } from "../../components/usePhone";
import { Screen } from "../../lib/screens";
import {
  emergencyCards,
  plannedWorkforce,
  useGame,
  go,
  officeFocus,
  speed,
} from "../../stores/game";
import { activeDisaster } from "../../stores/messages";
import {
  access,
  marketAccess,
  officeLevel,
  officeNames,
} from "../../engine/offices";
import { ClaimPin } from "./ClaimPin";
import { ProvinceActivity } from "./ActivityBlips";
import {
  disasterView,
  overviewScale,
  watchPortfolioActivity,
} from "./mapLayout";
import { useWeather, WeatherControls, WeatherLayer } from "./Weather";
import { interviewDue, world, type Active } from "../../engine/model";
import { province } from "../../engine/geo";
import { published, yearLabel } from "../../engine/republic";
import { currentRuns } from "../../engine/prevention";
import { countryStatistics } from "../../engine/awareness";
import { type Camera, Terrain } from "./Terrain";
import { watchLabels } from "./labelLayout";
import { atlasBounds } from "./atlas";
import { stats, type Look, extras, statLabel } from "./statistics";
import { Reading } from "./Reading";
import { demographicData } from "./demographics";
import { DemographicControls, DemographicReading } from "./DemographicControls";
import { competitorBars, policyBars } from "./settlementBars";
import { PolicyMix } from "./PolicyMix";
import { PolicyKey, PolicyStacks } from "./PolicyStacks";
import { Legend } from "./Legend";
import { Timeline } from "./Timeline";
import { SitePanel } from "./SitePanel";
import { Actions } from "./Actions";
import { rounded, date } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("map");
const dragThreshold = 4;
const zoomStep = 1.3;
const minZoom = 1 / zoomStep;

export function Country({
  background = false,
  portfolio = false,
}: {
  background?: boolean;
  portfolio?: boolean;
}) {
  const phone = usePhone();
  const [timeline, showTimeline] = useState(false);
  const pinch = useRef(0);
  const g = useGame(),
    weather = useWeather(g),
    rep = useMemo(() => countryStatistics(g), [g, g.period, g.seed]),
    [app, setApp] = useState<PixiApplication | null>(null),
    el = useRef<HTMLDivElement>(null),
    terrain = useRef<HTMLDivElement>(null),
    disasters = useRef<HTMLCanvasElement>(null);
  const view = useRef({
      zoom: minZoom,
      pan: [0, 0],
      w: 1200,
      h: 800,
      preview: false,
      phone,
    }),
    camera = useRef<Camera>({ pending: null, markers: null });
  const [stat, setStat] = useMapSetting(g, "stat"),
    [historyMode, setMode] = useMapSetting(g, "historyMode"),
    [demographics, showDemographics] = useMapSetting(g, "demographics"),
    [filter, setFilter] = useMapSetting(g, "filter"),
    [policyLine, setPolicyLine] = useMapSetting(g, "policyLine"),
    [pick, setPick] = useMapSetting(g, "pick"),
    [extra, setExtra] = useMapSetting(g, "extra"),
    [trendHazards, setTrendHazards] = useMapSetting(g, "trendHazards"),
    [open, setOpen] = useState(false),
    [hideStats, setHideStats] = useState(false),
    [selected, select] = useState(officeFocus),
    [hover, setHover] = useState(-1),
    [carrier, setCarrier] = useState<number | null>(null),
    [whole, setWhole] = useState(false);
  // Office links can now target a map that is already mounted.
  useLayoutEffect(() => {
    if (officeFocus < 0) return;
    select(officeFocus);
    setWhole(false);
    setOpen(false);
    setHideStats(false);
  }, [officeFocus]);
  // Reveal the portfolio on arrival and when play resumes, leaving players
  // free to explore other layers and provinces between those moments.
  const playingPortfolio = portfolio && speed > 0;
  useLayoutEffect(() => {
    if (!portfolio) return;
    setExtra((old) => (old.book ? old : { ...old, book: true }));
    select(-1);
    setHover(-1);
    setWhole(false);
    setOpen(false);
    showTimeline(false);
    showDemographics(false);
    if (weather.visible) weather.toggle(false);
  }, [portfolio, playingPortfolio]);
  const candidate =
    g.office === -1 && !whole && rep.sites[selected]?.kind === "city"
      ? rep.sites[selected]
      : undefined;
  const preview = !!candidate;
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    onTerrain: boolean;
    moved: boolean;
  } | null>(null);
  const [ready, setReady] = useState(false);
  const disaster = g.ending
    ? undefined
    : activeDisaster(g, emergencyCards(g)[0]);
  useLayoutEffect(() => {
    // Keep the backdrop in sync with the simulation without animating at full speed.
    if (app) app.ticker.maxFPS = background && !disaster ? 10 : 0;
  }, [app, background, disaster]);
  const frame = () => {
    const { zoom, pan, w, h } = view.current,
      base = overviewScale(w, h, view.current.phone, view.current.preview),
      s = base * zoom;
    return {
      base,
      s,
      x: (w - 1200 * s) / 2 + pan[0],
      y: (h - 800 * s) / 2 + pan[1],
    };
  };
  const clampPan = (p: number[], sc: number) => {
    const { w, h } = view.current;
    const { x, y, width, height } = atlasBounds;
    return [
      [w, 1200, x, width],
      [h, 800, y, height],
    ].map(([extent, span, start, size], i) => {
      const center = (extent - span * sc) / 2,
        hi = -start * sc - center,
        lo = extent - (start + size) * sc - center;
      // The atlas has extra sea on the east side. When fitting by height,
      // crossing the full-width threshold must not push a centred view west.
      if (view.current.phone && lo <= hi)
        return Math.min(Math.max(0, hi), Math.max(Math.min(0, lo), p[i]));
      return lo > hi ? 0 : Math.min(hi, Math.max(lo, p[i]));
    });
  };
  function queueView() {
    const { x, y, s } = frame();
    if (s > 0) camera.current.pending = { x, y, s, zoom: view.current.zoom };
  }
  function centerOn(x: number, y: number, zoom: number) {
    const v = view.current;
    v.zoom = zoom;
    const { s } = frame();
    v.pan = clampPan([(600 - x) * s, (400 - y) * s], s);
    queueView();
  }
  function focusDisaster(event: Active) {
    const { w, h } = view.current;
    if (!w || !h) return;
    const { x, y, zoom } = disasterView(event, rep, w, h, frame().base);
    centerOn(x, y, Math.max(minZoom, zoom));
  }
  useLayoutEffect(() => {
    const state = camera.current;
    const layout = watchLabels(state.markers!, rep.sites);
    state.placeLabels = layout.place;
    return () => {
      layout.disconnect();
      state.placeLabels = undefined;
    };
  }, [rep.sites, extra.rivals && !background]);
  useLayoutEffect(() => {
    const r = terrain.current!.getBoundingClientRect();
    view.current.phone = phone;
    view.current.w = r.width;
    view.current.h = r.height;
    if (view.current.preview !== preview) {
      view.current.preview = preview;
      return fitCountry();
    }
    queueView();
  }, [preview, phone, disaster]);
  useEffect(() => {
    // Panels overlay the terrain. Only resizing the terrain changes the camera.
    const box = terrain.current!;
    const obs = new ResizeObserver(() => {
      // Pixi's resizeTo listens to window resize, but closing the guide can
      // change just the workspace. Keep its backing canvas in sync as well.
      const atlas = el.current!;
      if (
        app &&
        (Math.abs(app.screen.width - atlas.clientWidth) >= 1 ||
          Math.abs(app.screen.height - atlas.clientHeight) >= 1)
      )
        app.resize();
      const oldScale = frame().s;
      const { width, height } = box.getBoundingClientRect();
      view.current.w = width;
      view.current.h = height;
      if (disaster) return focusDisaster(disaster);
      const scale = frame().s;
      if (scale && oldScale) {
        view.current.pan = clampPan(
          view.current.pan.map((p) => (p * scale) / oldScale),
          scale,
        );
      }
      queueView();
    });
    obs.observe(box);
    return () => obs.disconnect();
  }, [app, disaster]);
  useEffect(() => {
    Promise.all(
      ['20px "Special Elite"', '24px "IM Fell English SC"'].map((f) =>
        document.fonts.load(f),
      ),
    ).then(() => setReady(true));
  }, []);
  const latest = g.interviews?.[0];
  const claim =
    latest &&
    !g.ending &&
    (interviewDue(g) ||
      latest.result?.day === g.day ||
      (latest.refusal && !latest.result))
      ? latest
      : undefined;
  const town =
    claim && rep.sites[claim.claim.site ?? g.agents[claim.claim.agent].site];
  // Muted disasters are answered before the next render. Pan only on arrival.
  const previousEvents = useRef(g.active);
  useLayoutEffect(() => {
    const previous = previousEvents.current;
    previousEvents.current = g.active;
    if (disaster || town || g.ending) return;
    const arrival = g.active.find(
      (event) => event.hazard !== undefined && !previous.includes(event),
    );
    if (arrival) focusDisaster(arrival);
  }, [g.active]);
  const lastDisaster = useRef(disaster);
  useLayoutEffect(() => {
    // Refit once when the paper closes and the full map is available again.
    const previous = lastDisaster.current;
    lastDisaster.current = disaster;
    if (!disaster && !town && !previous) return;
    select(-1);
    setHover(-1);
    setOpen(false);
    if (disaster) focusDisaster(disaster);
    else if (town) centerOn(town.x, town.y, 2);
    else if (previous) focusDisaster(previous);
  }, [disaster, claim?.claim.id, claim?.result?.day]);
  // The household sample has no historical series. Keep the timeline selection
  // intact while showing the current market and latest published census.
  const pub = published(g.period),
    t = demographics ? pub - 1 : Math.min(pick ?? pub - 1, pub - 1),
    mode = demographics ? "year" : historyMode;
  const liveMarket = demographics && filter.metric === "uninsured";
  const demographic = useMemo(
    () =>
      demographics ? demographicData(g.agents, rep, t, filter) : undefined,
    [
      demographics,
      g.agents,
      rep,
      t,
      filter,
      liveMarket && g.day,
      liveMarket && g.book.length,
    ],
  );
  const analysts = g.teams[3].count;
  const statNow = demographics
    ? "population"
    : stats.find((s) => s.id === stat)!.unlock > analysts
      ? "theft"
      : stat;
  const look = useMemo<Look>(() => {
    const active = mode === "trend" ? { ...extra, ...trendHazards } : extra;
    return {
      stat: statNow,
      demographic,
      mode,
      t,
      extra: active,
      selected:
        whole && selected >= 0
          ? { province: rep.sites[selected].area }
          : selected,
    };
  }, [
    statNow,
    mode,
    t,
    extra,
    trendHazards,
    selected,
    whole,
    rep,
    demographic,
  ]);
  function fitCountry() {
    view.current.zoom = minZoom;
    view.current.pan = [0, 0];
    queueView();
  }
  // Keep the point under the cursor fixed until the widest overview.
  function focus(z: number, px = view.current.w / 2, py = view.current.h / 2) {
    const { w, h } = view.current,
      v = frame();
    z = Math.max(minZoom, Math.min(6, z));
    if (z === view.current.zoom || !v.s) return;
    if (z === minZoom) return fitCountry();
    const wx = (px - v.x) / v.s,
      wy = (py - v.y) / v.s,
      ns = v.base * z;
    view.current.zoom = z;
    view.current.pan = clampPan(
      [px - wx * ns - (w - 1200 * ns) / 2, py - wy * ns - (h - 800 * ns) / 2],
      ns,
    );
    queueView();
  }
  const policies =
    look.extra.book && g.office >= 0
      ? policyBars(g, rep.sites, policyLine)
      : null;
  const comparison =
    extra.rivals && !background
      ? competitorBars(g, rep.sites, policyLine, policies)
      : null;
  const stack = comparison?.groups.find((group) => group.owner === carrier);
  const tip =
    hover >= 0 &&
    (carrier !== null
      ? stack?.counts[hover]
      : hover !== look.selected || policies?.counts[hover])
      ? rep.sites[hover]
      : null;
  const tipRef = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLButtonElement>(null);
  function inspect(
    button: HTMLButtonElement,
    id: number,
    owner: number | null = null,
  ) {
    anchor.current = button;
    setCarrier(owner);
    setHover(id);
  }
  useLayoutEffect(() => {
    const card = tipRef.current;
    if (!card || !anchor.current) return;
    const target = anchor.current;
    const rect = (
        target.closest(".policyStacks") ?? target
      ).getBoundingClientRect(),
      atlas = el.current!.getBoundingClientRect();
    const height = card.offsetHeight;
    const left =
      rect.right + card.offsetWidth + 16 <= atlas.right
        ? rect.right + 8
        : rect.left - card.offsetWidth - 8;
    card.style.left = Math.max(6, left - atlas.left) + "px";
    card.style.top =
      Math.max(
        6,
        Math.min(
          rect.top - atlas.top - height / 2,
          terrain.current!.clientHeight - height,
        ),
      ) + "px";
  }, [tip, look, g.day, carrier, policyLine]);
  const actions = selected >= 0 && g.office >= 0 && !claim;
  const needsProduct =
    !g.products.some(Boolean) &&
    !g.offers.some((offer) => offer.state === "signed");
  const showActivity = !!policies && !background;
  const overlayCount = extras.filter((x) => look.extra[x.id]).length;
  const policyLabel =
    phone &&
    showActivity &&
    !demographics &&
    statNow === "population" &&
    overlayCount === 1;
  const compactKey = actions || preview;
  const statsHidden = actions && !phone && hideStats;
  // A new selection starts at the photo and needs its own panel resize observer.
  const panelKey = whole ? `province-${selected}` : selected;
  useLayoutEffect(() => {
    if (showActivity) return watchPortfolioActivity(el.current!, phone);
  }, [
    showActivity,
    phone,
    timeline,
    demographics,
    actions,
    statsHidden,
    panelKey,
    g,
    policyLine,
  ]);
  function closeForWeather() {
    setOpen(false);
    select(-1);
  }
  function chooseSite(id: number) {
    select(id);
    setWhole(false);
    setOpen(false);
    if (phone) {
      setHideStats(false);
      setHover(-1);
    }
  }
  return (
    <div
      className={preview ? "atlas choosingHQ" : "atlas"}
      data-office-selection={actions || undefined}
      ref={el}
      onTouchStart={(e) => {
        if (!phone || e.touches.length !== 2 || !drag.current) return;
        const a = e.touches[0],
          b = e.touches[1];
        pinch.current = Math.hypot(
          a.clientX - b.clientX,
          a.clientY - b.clientY,
        );
        // A pinch that starts on a city must not also tap it on release.
        e.currentTarget.setPointerCapture(drag.current.id);
        drag.current = null;
        setHover(-1);
      }}
      onTouchMove={(e) => {
        if (!pinch.current || e.touches.length !== 2) return;
        const a = e.touches[0],
          b = e.touches[1];
        const distance = Math.hypot(
          a.clientX - b.clientX,
          a.clientY - b.clientY,
        );
        const rect = e.currentTarget.getBoundingClientRect();
        focus(
          (view.current.zoom * distance) / pinch.current,
          (a.clientX + b.clientX) / 2 - rect.left,
          (a.clientY + b.clientY) / 2 - rect.top,
        );
        pinch.current = distance;
      }}
      onTouchEnd={() => {
        pinch.current = 0;
      }}
      onTouchCancel={() => {
        pinch.current = 0;
      }}
      onWheel={(e) => {
        // Zoom over the map itself; panels and controls on top of it scroll as usual.
        if (
          !(e.target as Element).closest(
            ".terrain, .site, .siteTip, .cartouche, .policyStack",
          )
        )
          return;
        if (!e.deltaY) return;
        if (hover >= 0) setHover(-1);
        const rect = e.currentTarget.getBoundingClientRect();
        const unit =
          e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? rect.height : 1;
        const delta = Math.max(-240, Math.min(240, e.deltaY * unit));
        focus(
          view.current.zoom * Math.exp(-delta * 0.0014),
          e.clientX - rect.x,
          e.clientY - rect.y,
        );
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        const surface = (e.target as Element).closest(
          ".terrain, .site, .policyStack",
        );
        if (!surface) return;
        drag.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          onTerrain: surface === terrain.current,
          moved: false,
        };
        surface.setPointerCapture(e.pointerId);
        setOpen(false);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId || !(e.buttons & 1)) return;
        const dx = e.clientX - d.x,
          dy = e.clientY - d.y;
        if (!d.moved) {
          if (Math.hypot(dx, dy) < dragThreshold) return;
          // Capture on the atlas so a drag starting on a marker cannot select it.
          e.currentTarget.setPointerCapture(e.pointerId);
          d.moved = true;
          setHover(-1);
        }
        d.x = e.clientX;
        d.y = e.clientY;
        const { pan } = view.current;
        view.current.pan = clampPan([pan[0] + dx, pan[1] + dy], frame().s);
        queueView();
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        drag.current = null;
        if (
          !d.onTerrain ||
          d.moved ||
          e.button !== 0 ||
          Math.hypot(e.clientX - d.x, e.clientY - d.y) >= dragThreshold
        )
          return;
        const rect = e.currentTarget.getBoundingClientRect();
        const { x, y, s } = frame();
        if (!s) return;
        const area = province([
          (d.x - rect.left - x) / s,
          (d.y - rect.top - y) / s,
        ]);
        if (area < 0) return;
        // Capital site IDs match province IDs and provide the city tab.
        select(area);
        setWhole(true);
        if (phone) setHideStats(false);
      }}
      onPointerCancel={(e) => {
        if (drag.current?.id === e.pointerId) drag.current = null;
      }}
      onLostPointerCapture={(e) => {
        if (
          drag.current?.id === e.pointerId &&
          !e.currentTarget.hasPointerCapture(e.pointerId)
        )
          drag.current = null;
      }}
    >
      <div className="terrain" ref={terrain}>
        {ready && (
          <Application
            onInit={setApp}
            resizeTo={el}
            resolution={Math.min(devicePixelRatio, 2)}
            autoDensity
            antialias
            background={0xa9c1be}
          >
            <Terrain
              rep={rep}
              look={look}
              camera={camera}
              disasters={disasters}
              phone={phone}
            />
          </Application>
        )}
        {/* The last scene can still be clearing after its active days end. */}
        <canvas
          className="disasterInk"
          ref={disasters}
          width={0}
          height={0}
          aria-hidden="true"
        />
      </div>
      <div className="cartouche">
        <small>{tr("REPUBLIC OF")}</small>
        <strong>{tr("VALDORIA")}</strong>
        <span>
          {tr("✦   National atlas ·")} {yearLabel(t)} &nbsp; ✦
        </span>
      </div>
      <div
        className="mapMarkers"
        data-mode={mode}
        data-comparison={!!comparison || undefined}
        ref={(node) => {
          camera.current.markers = node;
        }}
      >
        {phone && (
          <div
            className="mapEdge"
            style={{
              width: atlasBounds.width,
              height: atlasBounds.height,
              transform: `scale(var(--s)) translate(${atlasBounds.x}px, ${atlasBounds.y}px)`,
            }}
          />
        )}
        {candidate && (
          <svg
            className="reachRoutes"
            viewBox="0 0 1200 800"
            aria-hidden="true"
          >
            {rep.sites
              .filter((site) => site.kind === "city" && site !== candidate)
              .map((site) => (
                <line
                  key={site.id}
                  x1={candidate.x}
                  y1={candidate.y}
                  x2={site.x}
                  y2={site.y}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
          </svg>
        )}
        {!claim && (
          <WeatherLayer forecast={weather} closeOthers={closeForWeather} />
        )}
        {claim && town && <ClaimPin site={town} file={claim} />}
        {showActivity && (
          <ProvinceActivity
            key={g.campaign?.id}
            g={g}
            sites={rep.sites}
            line={policyLine}
            setLine={setPolicyLine}
            phone={phone}
          />
        )}
        {rep.sites.map((site) => {
          const capital = site.kind === "city";
          const reach =
            candidate && capital
              ? rounded(100 * access[site === candidate ? 3 : 0])
              : undefined;
          const office = capital && g.offices[site.id];
          const count =
            comparison || site.kind === "village"
              ? 0
              : (policies?.counts[site.id] ?? 0);
          const height =
            policies && count ? Math.max(4, (54 * count) / policies.max) : 0;
          return (
            <button
              key={site.id}
              data-affected={
                (disaster?.kind !== "epidemic" &&
                  disaster?.sites?.includes(site.id)) ||
                undefined
              }
              className={
                "site " +
                site.kind +
                (g.office === site.id ? " hq" : "") +
                (office && (office.opens || office.level) ? " regional" : "") +
                (look.selected === site.id ? " chosen" : "")
              }
              style={{
                translate: `calc(${site.x}px * var(--s)) calc(${site.y}px * var(--s))`,
                ...(height && { "--bar-height": height + "px" }),
              }}
              onClick={() => chooseSite(site.id)}
              onPointerEnter={(e) => inspect(e.currentTarget, site.id)}
              onPointerMove={(e) => {
                if (!e.buttons && hover !== site.id)
                  inspect(e.currentTarget, site.id);
              }}
              onFocus={(e) => inspect(e.currentTarget, site.id)}
              onBlur={() => setHover(-1)}
              aria-describedby={tip === site && !stack ? "site-tip" : undefined}
              onPointerLeave={() => setHover(-1)}
              aria-label={
                reach === undefined
                  ? site.name
                  : tr("{0} · {1}% market reach", site.name, reach)
              }
            >
              {height > 0 && <b className="policyBar" aria-hidden="true" />}
              <i>
                {capital ? (
                  g.office === site.id || candidate === site ? (
                    <Building2 size={15} />
                  ) : office && office.opens ? (
                    <HardHat size={16} />
                  ) : office && office.level === 2 ? (
                    <Landmark size={15} />
                  ) : office && office.level === 1 ? (
                    <Store size={15} />
                  ) : site.id === 0 ? (
                    <Star size={15} fill="currentColor" />
                  ) : (
                    ""
                  )
                ) : (
                  ""
                )}
              </i>
              <span>
                {site.name}
                {reach !== undefined && (
                  <b className="marketReach">
                    {site === candidate
                      ? tr("{0}% market reach", reach)
                      : reach + "%"}
                  </b>
                )}
                {count > 0 && <b className="policyCount">{rounded(count)}</b>}
                {capital &&
                  currentRuns(g).some(
                    (r) => !r.finished && (r.area < 0 || r.area === site.area),
                  ) && (
                    <b
                      className="preventionDot"
                      title={tr("Active prevention campaign")}
                    >
                      {" "}
                      ●
                    </b>
                  )}
              </span>
            </button>
          );
        })}
        {comparison &&
          rep.sites.map(
            (site) =>
              site.kind !== "village" && (
                <PolicyStacks
                  key={site.id}
                  site={site}
                  comparison={comparison}
                  active={hover === site.id ? carrier : null}
                  inspect={inspect}
                  clear={() => setHover(-1)}
                />
              ),
          )}
      </div>
      {tip && stack && (
        <div
          className="siteTip withPolicies stackTip"
          id="site-tip"
          role="tooltip"
          ref={tipRef}
        >
          <div className="siteTipTitle">
            <b>{tip.name}</b>
            {stack.owner ? tr("Estimated policies") : date(g.day)}
          </div>
          <PolicyMix
            byLine={stack.byLine[tip.id]}
            selected={policyLine}
            label={tr(stack.name)}
          />
        </div>
      )}
      {tip && !stack && (
        <div
          className={
            policies?.byLine[tip.id].some(Boolean)
              ? "siteTip withPolicies"
              : "siteTip"
          }
          id="site-tip"
          role="tooltip"
          ref={tipRef}
        >
          <div className="siteTipTitle">
            <b>{tip.name}</b>
            <time>
              {demographic && filter.metric !== "population"
                ? tr("Current sample")
                : yearLabel(t)}
            </time>
          </div>
          <span>
            {tr(
              tip.kind === "city"
                ? "Capital"
                : tip.kind === "town"
                  ? "Town"
                  : "Village",
            )}
            {" · "}
            {tr(world.cities[tip.area].label)}
          </span>
          {tip.kind === "city" && g.office >= 0 && (
            <span>
              {tr(officeNames[officeLevel(g, tip.area)])} ·{" "}
              {tr("{0}% access", rounded(marketAccess(g, tip.area) * 100))}
              {g.offices[tip.area].opens > 0 &&
                " · " + tr("Opens {0}", date(g.offices[tip.area].opens))}
            </span>
          )}
          {demographic ? (
            <DemographicReading data={demographic} scope={tip.id} />
          ) : (
            <Reading
              rep={rep}
              scope={tip.id}
              stat={statNow}
              t={t}
              mode={mode}
            />
          )}
          {policies && (
            <PolicyMix byLine={policies.byLine[tip.id]} selected={policyLine} />
          )}
        </div>
      )}
      {!claim && !background && (
        <WeatherControls
          g={g}
          forecast={weather}
          busy={selected >= 0 || open}
          closeOthers={closeForWeather}
        />
      )}
      <div className="layers">
        <section className="layerButtons">
          <button
            className="dark"
            aria-pressed={demographics}
            onClick={() => {
              showDemographics(!demographics);
              setOpen(false);
            }}
          >
            <UsersRound size={17} />
            {tr("Demographics")}
          </button>
          <button
            onClick={() => setOpen(!open)}
            className="dark"
            aria-expanded={open}
          >
            <Layers size={17} />
            {tr(
              policyLabel
                ? "Your policies"
                : demographics
                  ? "Layers"
                  : statLabel(statNow),
            )}
            {!policyLabel && overlayCount > 0 && " + " + overlayCount}
            <ChevronDown size={16} />
          </button>
        </section>
        {open && (
          <div>
            <small>{tr("Statistic")}</small>
            {stats.map((x) => {
              const locked = analysts < x.unlock;
              return (
                <button
                  key={x.id}
                  disabled={locked}
                  onClick={() => {
                    setStat(x.id);
                    showDemographics(false);
                  }}
                  role="radio"
                  aria-checked={!demographics && statNow === x.id}
                >
                  {locked ? (
                    <LockKeyhole size={15} />
                  ) : (
                    <i className="radio">
                      {!demographics && statNow === x.id && <b />}
                    </i>
                  )}
                  {tr(statLabel(x.id))}
                  {locked && (
                    <small>
                      · {x.unlock} {tr("analyst")}
                    </small>
                  )}
                </button>
              );
            })}
            <small>{tr("Overlays")}</small>
            {!claim && weather.available && (
              <button
                role="checkbox"
                aria-checked={weather.visible}
                onClick={() => {
                  weather.toggle(!weather.visible);
                  setOpen(false);
                  select(-1);
                }}
              >
                <i>{weather.visible && <Check size={14} />}</i>
                {tr("Weather forecast")}
              </button>
            )}
            {extras.map((x) => (
              <button
                key={x.id}
                data-overlay={x.id}
                onClick={() => {
                  if (
                    mode === "trend" &&
                    (x.id === "tracks" || x.id === "hazards")
                  )
                    setTrendHazards({
                      ...trendHazards,
                      [x.id]: !trendHazards[x.id],
                    });
                  else setExtra({ ...extra, [x.id]: !extra[x.id] });
                }}
                role="checkbox"
                aria-checked={look.extra[x.id]}
              >
                <i>{look.extra[x.id] && <Check size={14} />}</i>
                {tr(x.label)}
                {(x.id === "tracks" || x.id === "hazards") && (
                  <small>
                    {tr(
                      mode === "trend"
                        ? yearLabel(Math.max(0, t - 29)) + "–"
                        : "",
                    )}
                    {yearLabel(t)}
                  </small>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="zoom">
        <button
          title={tr("Zoom in")}
          onClick={() => focus(view.current.zoom * zoomStep)}
        >
          <Plus />
        </button>
        <button
          title={tr("Zoom out")}
          onClick={() => focus(view.current.zoom / zoomStep)}
        >
          <Minus />
        </button>
        <button title={tr("Fit country")} onClick={fitCountry}>
          <Scan />
        </button>
      </div>
      <Legend
        key={String(compactKey)}
        compact={compactKey}
        stat={statNow}
        mode={mode}
        t={t}
        rep={rep}
        look={look}
        g={g}
        policyMax={policies?.max}
        policyKey={
          comparison && (
            <PolicyKey
              comparison={comparison}
              line={policyLine}
              setLine={showActivity ? undefined : setPolicyLine}
            />
          )
        }
      />
      {phone && !demographic && (
        <button
          className="dark mapYear"
          aria-expanded={timeline}
          aria-label={tr("Map view") + " · " + yearLabel(t)}
          onClick={() => showTimeline(!timeline)}
        >
          <CalendarDays size={16} /> {yearLabel(t)}
        </button>
      )}
      {demographic ? (
        <DemographicControls
          data={demographic}
          change={setFilter}
          close={() => showDemographics(false)}
        />
      ) : (
        (!phone || timeline) && (
          <Timeline
            rep={rep}
            g={g}
            stat={statNow}
            t={t}
            pub={pub}
            mode={mode}
            setMode={setMode}
            setPick={setPick}
            setStat={setStat}
            area={rep.sites[selected]?.area ?? -1}
          />
        )
      )}
      {selected < 0 && g.office === -1 && (
        <div className="prompt">
          <div className="emblem">
            <Building2 size={26} />
          </div>
          <div>
            <h2>{tr("Choose a gold capital for your HQ")}</h2>
          </div>
        </div>
      )}
      {(!phone || selected < 0) &&
        g.office >= 0 &&
        (needsProduct ||
          !plannedWorkforce(g).teams.some((team) => team.count > 0)) && (
          <button
            className="prompt"
            onClick={() =>
              go(needsProduct ? Screen.Products : Screen.Workforce)
            }
          >
            <div className="emblem">
              {needsProduct ? <Building2 /> : <UsersRound />}
            </div>
            <div>
              <h2>
                {needsProduct
                  ? tr("Launch your first product")
                  : tr("Hire staff to run your business")}
              </h2>
            </div>
            <ArrowRight />
          </button>
        )}
      <Actions
        g={g}
        site={actions ? rep.sites[selected] : undefined}
        whole={whole}
        background={background}
      />
      {statsHidden && (
        <button
          className="dark restoreStats"
          onClick={() => setHideStats(false)}
        >
          <Plus size={16} />
          {tr("Statistics")}
        </button>
      )}
      {selected >= 0 && !statsHidden && (
        <SitePanel
          key={panelKey}
          chooseCapital={phone && candidate ? chooseSite : undefined}
          minimize={actions && !phone ? () => setHideStats(true) : undefined}
          demographic={demographic}
          rep={rep}
          g={g}
          site={rep.sites[selected]}
          whole={whole}
          t={t}
          pub={pub}
          stat={statNow}
          mode={mode}
          onClose={() => select(-1)}
        />
      )}
    </div>
  );
}
