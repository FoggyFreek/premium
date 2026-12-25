import { useSyncExternalStore } from "react";

// Match the mobile stylesheet, including phones rotated to landscape.
export const phoneQuery =
  "(max-width: 760px), (pointer: coarse) and (max-width: 960px) and (max-height: 540px)";
const phone =
  typeof window !== "undefined" ? window.matchMedia?.(phoneQuery) : undefined;
const matches = () => phone?.matches ?? false;
function subscribe(update: () => void) {
  if (!phone) return () => {};
  phone.addEventListener("change", update);
  return () => phone.removeEventListener("change", update);
}

export function usePhone() {
  return useSyncExternalStore(subscribe, matches, () => false);
}
