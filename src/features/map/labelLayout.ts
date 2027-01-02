import type { Site } from "../../engine/republic";

type Label = Pick<Site, "x" | "y" | "kind"> & {
  width: number;
  height: number;
  gap: number;
  bar: boolean;
};
type Box = { x: number; y: number; w: number; h: number };
const intersects = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w + 4 &&
  Math.abs(a.y - b.y) * 2 < a.h + b.h + 4;

// Sites are ordered by city, town, then village. Keep each pin anchored and
// give the earlier settlements first choice of space for their names.
export function labelPositions(labels: Label[], scale: number) {
  const placed: Box[] = [];
  const pins = labels.map((l) => ({
    x: l.x * scale,
    y: l.y * scale,
    w: l.kind === "city" ? 24 : 10,
    h: l.kind === "city" ? 24 : 10,
  }));
  return labels.map(({ width: w, height: h, gap, kind, bar }, i) => {
    if (!w || !h) return null;
    const pin = pins[i];
    const y = gap + h / 2;
    const side = gap + w / 2;
    const offsets = [[0, y]];
    if (kind !== "city") {
      if (!bar) offsets.push([0, -y]);
      offsets.push([side, 0], [-side, 0]);
      // Keep the pin within the nameplate's width when nudging it sideways.
      offsets.push([w / 3, y], [-w / 3, y]);
      if (!bar) offsets.push([w / 3, -y], [-w / 3, -y]);
    }
    for (const [dx, dy] of offsets) {
      const box = { x: pin.x + dx, y: pin.y + dy, w, h };
      if (
        kind !== "city" &&
        (placed.some((b) => intersects(b, box)) ||
          pins.some((b, j) => i !== j && intersects(b, box)))
      )
        continue;
      placed.push(box);
      return { x: dx, y: dy - y };
    }
    return null;
  });
}

// Read layout only when text, fonts or breakpoints change. During a wheel
// gesture Pixi can place the labels using just the cached dimensions.
export function watchLabels(markers: HTMLElement, sites: Site[]) {
  const comparing = markers.hasAttribute("data-comparison");
  const nodes = Array.from(
    markers.querySelectorAll<HTMLElement>(".site > span"),
  );
  let labels: Label[] = [];
  let scale = Number(markers.style.getPropertyValue("--s"));
  function place(s: number) {
    scale = s;
    if (!scale) return;
    const positions = labelPositions(labels, s);
    positions.forEach((p, i) => {
      const node = nodes[i];
      node.toggleAttribute("data-crowded", !p && labels[i].width > 0);
      node.style.translate = p && (p.x || p.y) ? `${p.x}px ${p.y}px` : "";
    });
  }
  const observer = new ResizeObserver(() => {
    labels = nodes.map((node, i) => {
      const pin = node.previousElementSibling as HTMLElement;
      const { x, y, kind } = sites[i];
      return {
        x,
        y,
        kind,
        width: node.offsetWidth,
        height: node.offsetHeight,
        gap: node.offsetTop - pin.offsetHeight / 2,
        bar: !!pin.previousElementSibling || (comparing && kind !== "village"),
      };
    });
    place(scale);
  });
  for (const node of nodes) observer.observe(node, { box: "border-box" });
  return { place, disconnect: () => observer.disconnect() };
}
