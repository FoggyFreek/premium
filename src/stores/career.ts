import { useSyncExternalStore } from "react";
import type { Game } from "../engine/model";
import { isMuted } from "./messages";
import {
  badgeIds,
  emptyProgress,
  observe,
  type Badge,
  type Topic,
} from "../lib/achievements";

const key = "premium:career:1";
type Career = {
  enabled: boolean;
  seen: Topic[];
  earned: Partial<Record<Badge, { company: string; day: number }>>;
  company: string;
  progress: ReturnType<typeof emptyProgress>;
};
export function readCareer(): Career {
  const fallback: Career = {
    enabled: true,
    seen: [],
    earned: {},
    company: "",
    progress: emptyProgress(),
  };
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!raw) return fallback;
    const progress = raw.progress;
    return {
      enabled: raw.enabled !== false,
      seen: Array.isArray(raw.seen) ? raw.seen : [],
      earned: Object.fromEntries(
        badgeIds
          .filter(
            (id) =>
              typeof raw.earned?.[id]?.company === "string" &&
              Number.isFinite(raw.earned[id].day),
          )
          .map((id) => [id, raw.earned[id]]),
      ),
      company: typeof raw.company === "string" ? raw.company : "",
      progress:
        progress &&
        typeof progress.backlog === "boolean" &&
        Number.isInteger(progress.year) &&
        Number.isInteger(progress.months)
          ? progress
          : fallback.progress,
    };
  } catch {
    return fallback;
  }
}
let career = readCareer();
let notices: Badge[] = [];
let warning = false;
let revision = 0;
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
function publish(save = true) {
  if (save)
    try {
      localStorage.setItem(key, JSON.stringify(career));
      warning = false;
    } catch {
      warning = true;
    }
  revision++;
  listeners.forEach((f) => f());
}
export function useCareer() {
  useSyncExternalStore(subscribe, () => revision);
  return { ...career, notices, warning };
}
export function setGuide(enabled: boolean) {
  career.enabled = enabled;
  publish();
}
export function visit(topic: Topic) {
  if (!career.enabled || career.seen.includes(topic)) return false;
  career.seen = [...career.seen, topic];
  publish();
  return true;
}
export function dismiss(id: Badge) {
  notices = notices.filter((n) => n !== id);
  publish(false);
}
function grant(g: Game, ids: Badge[], quiet = false) {
  const fresh = ids.filter((id) => !career.earned[id]);
  if (!fresh.length) return false;
  for (const id of fresh)
    career.earned[id] = { company: g.campaign?.name ?? "Company", day: g.day };
  if (!quiet && !isMuted("achievement")) notices = [...notices, ...fresh];
  return true;
}
export function viewedForecast(g: Game) {
  if (grant(g, ["forecast"])) publish();
}

// One active company, many career awards. Never put these in a replay or snapshot.
export function checkCareer(
  g: Game,
  event: "load" | "action" | "day",
  launchLine?: number,
) {
  const company = g.campaign?.id ?? "";
  // The end-of-run dialog takes over from in-play celebrations.
  if (event === "load" || g.ending) notices = [];
  if (company !== career.company) {
    career.company = company;
    career.progress = emptyProgress();
  }
  const progress = { ...career.progress };
  const ids = observe(g, progress, event === "day");
  // A preconfigured sandbox line may have been retired and launched again.
  if (
    launchLine !== undefined &&
    g.products[launchLine] &&
    !ids.includes("product")
  )
    ids.push("product");
  const changed = grant(g, ids, event === "load" || !!g.ending);
  const before = career.progress;
  if (
    changed ||
    before.backlog !== progress.backlog ||
    before.year !== progress.year ||
    before.months !== progress.months
  ) {
    career.progress = progress;
    publish();
  } else if (event === "load") publish(false);
}
