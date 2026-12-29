import type { Active } from "../../engine/model";
import type { Republic } from "../../engine/republic";
import { pileupRoad } from "./disasterRoutes";

// Fit the whole footprint, including events that cross province boundaries.
export function disasterView(
  event: Active,
  rep: Republic,
  width: number,
  height: number,
  base: number,
) {
  const { sites } = rep;
  const road = event.kind === "pileup" && pileupRoad(rep, event);
  const ids = road
    ? [road.a, road.b]
    : event.sites?.length
      ? event.sites
      : [event.area];
  const xs = ids.map((id) => sites[id].x);
  const ys = ids.map((id) => sites[id].y);
  const left = Math.min(...xs),
    right = Math.max(...xs);
  const top = Math.min(...ys),
    bottom = Math.max(...ys);
  // Leave room around the outer settlements for their names and effects.
  const fire = event.kind === "fire";
  const local = road || fire;
  const scale = Math.min(
    width / (right - left + (road ? 95 : fire ? 210 : 150)),
    height / (bottom - top + (fire ? 155 : 120)),
    local ? 4.5 : 3 * base,
  );
  return {
    x: (left + right) / 2 - (fire && sites[ids[0]].kind === "city" ? 22 : 0),
    y: (top + bottom) / 2 - (fire ? 20 : 0),
    zoom: Math.min(6, scale / base),
  };
}

export function overviewScale(
  w: number,
  h: number,
  phone: boolean,
  preview = false,
) {
  if (phone) return Math.min(w / 1010, h / 785);
  return preview ? Math.min(w / 860, h / 630) : w / 1200;
}

// West to east: Saltmere, Highfold, Aurel, Brennick. Keep simulation IDs.
export const activityOrder = [3, 2, 0, 1] as const;

// The panel stays centred on the timeline, including when the toolbar
// occupies its left edge. Only layout changes require a new measurement.
export function watchPortfolioActivity(atlas: HTMLElement, phone: boolean) {
  const panel = atlas.querySelector<HTMLElement>(".portfolioActivity")!;
  const timeline = atlas.querySelector<HTMLElement>(".timeline");
  const zoom = atlas.querySelector<HTMLElement>(".zoom")!;
  const stats = atlas.querySelector<HTMLElement>(".sitePanel");
  const key = phone ? null : atlas.querySelector<HTMLElement>(".legend");
  const report = panel.querySelector<HTMLElement>(".activityReport");
  const flights = atlas.querySelector<HTMLElement>(".activityFlights")!;
  const tracks = Array.from(
    panel.querySelectorAll<HTMLElement>(".activityTrack"),
  );
  const observer = new ResizeObserver(() => {
    const frame = atlas.getBoundingClientRect();
    const strip = phone ? undefined : timeline?.getBoundingClientRect();
    const middle = strip
      ? strip.left - frame.left + strip.width / 2
      : frame.width / 2;
    const bottom = strip ? strip.top - frame.top - 10 : frame.height - 60;
    const box = panel.getBoundingClientRect();
    const bars = tracks.map((track) => track.getBoundingClientRect());
    // Narrow maps hide the zoom controls, leaving statistics as the right edge.
    const controls = zoom.getBoundingClientRect();
    const boundary = controls.width ? controls : stats?.getBoundingClientRect();
    const start = strip ? strip.left - frame.left : 0;
    const edge =
      !phone && boundary?.width ? boundary.left - frame.left - 10 : frame.width;
    const width = Math.min(box.width, edge - start);
    const center = Math.min(middle, edge - width / 2);
    atlas.style.setProperty("--activity-center", center + "px");
    atlas.style.setProperty("--activity-width", width + "px");
    atlas.style.setProperty("--activity-space", edge - start + "px");
    atlas.style.setProperty(
      "--activity-room",
      center - box.width / 2 - start - 10 + "px",
    );
    atlas.style.setProperty(
      "--above-activity",
      frame.height - bottom + box.height + 10 + "px",
    );
    panel.style.top = bottom + "px";
    // Measure the key after accounting for the city panel and timeline.
    // The report stays above it as the key expands or switches statistic.
    if (key && report) {
      atlas.style.setProperty("--report-height", report.offsetHeight + "px");
      const pane = key.getBoundingClientRect();
      const left = Math.min(pane.left, frame.right - report.offsetWidth - 14);
      report.style.left = left - frame.left - center + box.width / 2 + "px";
      report.style.bottom = bottom - (pane.top - frame.top) + 12 + "px";
    }
    flights.style.setProperty(
      "--baseline",
      bottom + bars[0].bottom - box.bottom + "px",
    );
    flights.style.setProperty("--track-height", bars[0].height + "px");
    bars.forEach((bar, column) => {
      const area = activityOrder[column];
      // On phones CSS places the bars beside the country in landscape.
      const x = phone
        ? bar.left - frame.left + bar.width / 2
        : center + bar.left - box.left + (bar.width - box.width) / 2;
      flights.style.setProperty(`--bar-${area}-x`, x + "px");
    });
  });
  for (const node of [atlas, panel, zoom, ...tracks]) observer.observe(node);
  if (timeline) observer.observe(timeline);
  if (stats) observer.observe(stats);
  if (key) observer.observe(key);
  if (report) observer.observe(report);
  return () => {
    observer.disconnect();
    atlas.style.removeProperty("--activity-center");
    atlas.style.removeProperty("--activity-width");
    atlas.style.removeProperty("--activity-space");
    atlas.style.removeProperty("--activity-room");
    atlas.style.removeProperty("--above-activity");
    atlas.style.removeProperty("--report-height");
  };
}
