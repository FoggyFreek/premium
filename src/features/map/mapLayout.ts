export function overviewScale(
  w: number,
  h: number,
  phone: boolean,
  preview = false,
) {
  if (phone) return Math.min(w / 1010, h / 785);
  return preview ? Math.min(w / 860, h / 630) : w / 1200;
}

// Choose anchors in the unzoomed atlas, then let the same camera as the
// settlement pins handle every pan and zoom. Measure only on layout changes.
export function watchProvinceTotals(atlas: HTMLElement, phone: boolean) {
  const terrain = atlas.querySelector<HTMLElement>(".terrain")!;
  const title = atlas.querySelector<HTMLElement>(".cartouche")!;
  const key = atlas.querySelector<HTMLElement>(".legend")!;
  const panels = Array.from(
    atlas.querySelectorAll<HTMLElement>(".provinceTotals"),
  );
  const flights = atlas.querySelector<HTMLElement>(".activityFlights")!;
  const targets = panels.map((panel) =>
    Array.from(panel.querySelectorAll<HTMLElement>("[data-activity]")),
  );

  const observer = new ResizeObserver(() => {
    const w = terrain.clientWidth,
      h = terrain.clientHeight;
    if (!w || !h) return;
    const scale = overviewScale(w, h, phone);
    const height = panels[0].offsetHeight;
    const pad = height / 2 + 10;
    // Panel anchors zoom with the atlas. The symbols inside them keep their
    // screen size, including when a large count widens one of the columns.
    const boxes = panels.map((panel) => panel.getBoundingClientRect());
    const offsets = targets.map((cells, area) =>
      cells.map((cell) => {
        const sign = cell
          .querySelector(".activitySign")!
          .getBoundingClientRect();
        const box = boxes[area];
        return {
          kind: cell.dataset.activity,
          dx: sign.x + sign.width / 2 - (box.x + box.width / 2),
          dy: sign.y + sign.height / 2 - (box.y + box.height / 2),
        };
      }),
    );
    const top = Math.max(60, title.offsetTop + title.offsetHeight + 8);
    const yAt = (y: number) => 400 + (y - h / 2) / scale;
    const place = (area: number, x: number, y: number) => {
      const edge = (w / 2 - boxes[area].width / 2 - 8) / scale;
      x = Math.max(600 - edge, Math.min(600 + edge, x));
      panels[area].style.translate =
        `calc(${x}px * var(--s)) calc(${y}px * var(--s))`;
      for (const { kind, dx, dy } of offsets[area]) {
        const target = `--target-${area}-${kind}`;
        flights.style.setProperty(
          target + "-x",
          `calc(${x}px * var(--s) + ${dx}px)`,
        );
        flights.style.setProperty(
          target + "-y",
          `calc(${y}px * var(--s) + ${dy}px)`,
        );
      }
    };

    // On portrait maps use the empty sea above and below the capitals.
    if (phone && w < h) {
      const north = Math.max(yAt(top + pad), 40 - pad / scale);
      const south = Math.min(yAt(h - 60 - pad), 680 + pad / scale);
      place(0, 900, south);
      place(1, 1000, north);
      place(2, 200, north);
      place(3, 200, south);
      return;
    }

    // Reserve room under the title for both western provinces. The key
    // already scrolls when a risk scale or event makes it too tall.
    const north = Math.max(285, yAt(top + pad));
    const south = Math.min(492, yAt(key.offsetTop - pad));
    const bottom = Math.min(660, yAt(h - pad - (phone ? 60 : 0)));
    place(0, 750 + (660 - bottom), bottom); // Aurel, below the delta
    place(1, 1100, Math.max(305, yAt(60 + pad))); // Brennick, eastern sea
    place(2, 120, north); // Highfold, western mountains
    place(3, 86, Math.max(south, north + (height + 10) / scale)); // Saltmere Coast
    if (!phone)
      key.style.maxHeight = Math.max(100, h - top - height * 2 - 36) + "px";
  });
  for (const node of [terrain, title, key, ...panels, ...targets.flat()])
    observer.observe(node);
  return () => {
    observer.disconnect();
    key.style.removeProperty("max-height");
  };
}
