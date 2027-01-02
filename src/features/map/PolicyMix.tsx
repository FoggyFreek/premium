import { world } from "../../engine/model";
import { rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";

const tr = translator("map");
// Keep each product's colour stable across settlements.
const colours = [
  "#46cfb4",
  "#ffbe55",
  "#78afff",
  "#fa837c",
  "#c6a2ff",
  "#cee576",
  "#f79dcd",
  "#72dafa",
];

export function PolicyMix({
  byLine,
  selected,
  activity = false,
  label,
}: {
  byLine: number[];
  selected?: number;
  activity?: boolean;
  label?: string;
}) {
  const total = byLine.reduce((sum, n) => sum + n, 0);
  if (!total)
    return (
      <span>
        {tr(activity ? "No activity" : "No active policies here yet.")}
      </span>
    );

  let end = 0;
  const slices = byLine.flatMap((count, line) => {
    if (!count) return [];
    const start = end;
    end += count;
    const colour = colours[line] ?? "#a8b4c8";
    const stop = `${colour} ${start / total}turn ${end / total}turn`;
    const share = (100 * count) / total;
    const percent =
      share < 1
        ? "<1%"
        : share > 99 && count < total
          ? ">99%"
          : rounded(share) + "%";
    return [{ line, count, colour, stop, percent }];
  });
  const background =
    slices.length === 1
      ? slices[0].colour
      : `conic-gradient(${slices.map((s) => s.stop).join(", ")})`;
  return (
    <div className="policyMix">
      <span>
        <b>
          {label ?? tr(activity ? "Portfolio activity" : "Your policies today")}
        </b>{" "}
        {rounded(total)}
      </span>
      <div className="policyPie" style={{ background }} aria-hidden="true" />
      <ul>
        {slices.map(({ line, count, colour, percent }) => (
          <li key={line} aria-current={line === selected || undefined}>
            <i style={{ background: colour }} />
            {tr(world.lines[line] ?? "Unknown product")}
            <strong>{rounded(count)}</strong>
            <small>{percent}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PolicyFilter({
  line,
  setLine,
}: {
  line: number;
  setLine: (line: number) => void;
}) {
  return (
    <select
      aria-label={tr("Policy product")}
      value={line}
      onChange={(e) => setLine(Number(e.target.value))}
    >
      <option value={-1}>{tr("All products")}</option>
      {world.lines.map((name, index) => (
        <option key={index} value={index}>
          {tr(name)}
        </option>
      ))}
    </select>
  );
}
