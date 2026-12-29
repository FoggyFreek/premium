import LZ from "lz-string";
import type { Month } from "../engine/analytics";
import type { Game } from "../engine/model";

// Closed months hold most of a long company's save and almost never change.
// Compress each one once, so an autosave only rewrites the current state.
type Company = Pick<Game, "seed" | "campaign">;
const owner = (g: Company) => g.seed + ":" + (g.campaign?.id ?? "");

// Months lose their module detail after ten years, which needs a new copy.
const packed = new WeakMap<Month, { modules: boolean; text: string }>();
// A long company loaded without packed months would freeze if they were all
// compressed at once. Do a few per save and leave the rest in the save itself.
const perSave = 4;

// The first line names the company, followed by one compressed month per line.
// compressToUTF16 never produces a line break.
export function monthHistory(g: Company & Pick<Game, "months">) {
  const lines: string[] = [];
  let left = perSave;
  for (const month of g.months) {
    const modules = !!month.modules;
    let copy = packed.get(month);
    if (copy?.modules !== modules) {
      if (!left--) break;
      copy = { modules, text: LZ.compressToUTF16(JSON.stringify(month)) };
      packed.set(month, copy);
    }
    lines.push(copy.text);
  }
  return { text: [owner(g), ...lines].join("\n"), count: lines.length };
}

export function readMonths(
  g: Company,
  history: string | null | undefined,
  count: number,
) {
  const [name, ...lines] = history?.split("\n") ?? [];
  if (name !== owner(g) || lines.length < count)
    throw Error("Missing month history");
  return lines.slice(0, count).map((text) => {
    const month: Month = JSON.parse(LZ.decompressFromUTF16(text));
    packed.set(month, { modules: !!month.modules, text });
    return month;
  });
}
