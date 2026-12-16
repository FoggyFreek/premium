import { projectById } from "../../engine/systems";

export const weeks = (n: number) => n.toFixed(1).replace(/\.0$/, "");
export const percent = (n: number) => Math.round(100 * n) + "%";
export const name = (id: string) => projectById(id)!.name;
