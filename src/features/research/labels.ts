import { decimal } from "../../lib/format";
import { isSprint, projectById, systems } from "../../engine/systems";

export const weeks = (n: number) => decimal(n, 1).replace(/[.,]0$/, "");
export const percent = (n: number) => Math.round(100 * n) + "%";
export function name(id: string) {
  const x = projectById(id)!;
  return isSprint(id) ? systems[x.system].name + " sprint" : x.name;
}
export const duration = (days: number) =>
  Number.isFinite(days) ? weeks(days / 7) + " wk" : "—";
