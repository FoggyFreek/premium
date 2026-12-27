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
export function watchPortfolioActivity(atlas: HTMLElement) {
  const panel = atlas.querySelector<HTMLElement>(".portfolioActivity")!;
  const timeline = atlas.querySelector<HTMLElement>(".timeline");
  const zoom = atlas.querySelector<HTMLElement>(".zoom")!;
  const flights = atlas.querySelector<HTMLElement>(".activityFlights")!;
  const tracks = Array.from(
    panel.querySelectorAll<HTMLElement>(".activityTrack"),
  );
  const observer = new ResizeObserver(() => {
    const frame = atlas.getBoundingClientRect();
    const strip = timeline?.getBoundingClientRect();
    const middle = strip
      ? strip.left - frame.left + strip.width / 2
      : frame.width / 2;
    const bottom = strip ? strip.top - frame.top - 10 : frame.height - 60;
    const box = panel.getBoundingClientRect();
    const bars = tracks.map((track) => track.getBoundingClientRect());
    // The zoom controls move inwards when a settlement panel opens.
    const controls = zoom.getBoundingClientRect();
    const edge = controls.left - frame.left - 10;
    const start = strip ? strip.left - frame.left : 0;
    const center =
      controls.width && edge - start >= box.width
        ? Math.min(middle, edge - box.width / 2)
        : middle;
    atlas.style.setProperty(
      "--activity-room",
      center - box.width / 2 - start - 10 + "px",
    );
    atlas.style.setProperty(
      "--above-activity",
      frame.height - bottom + box.height + 10 + "px",
    );
    panel.style.left = center + "px";
    panel.style.top = bottom + "px";
    flights.style.setProperty(
      "--baseline",
      bottom + bars[0].bottom - box.bottom + "px",
    );
    flights.style.setProperty("--track-height", bars[0].height + "px");
    bars.forEach((bar, column) => {
      const area = activityOrder[column];
      const x = center + bar.left - box.left + (bar.width - box.width) / 2;
      flights.style.setProperty(`--bar-${area}-x`, x + "px");
    });
  });
  for (const node of [atlas, panel, zoom, ...tracks]) observer.observe(node);
  if (timeline) observer.observe(timeline);
  return () => {
    observer.disconnect();
    atlas.style.removeProperty("--activity-room");
    atlas.style.removeProperty("--above-activity");
  };
}
