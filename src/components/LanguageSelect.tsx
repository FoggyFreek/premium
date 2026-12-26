import { useSyncExternalStore } from "react";
import { Languages } from "lucide-react";
import {
  getLanguage,
  setLanguage,
  subscribeLanguage,
  translator,
} from "../lib/i18n";

const preference = "premium:language";
const tr = translator("app");

function applyLanguage(next: "en" | "nl") {
  document.documentElement.lang = next;
  setLanguage(next);
}

export function initializeLanguage() {
  let english = false;
  try {
    english = localStorage.getItem(preference) === "en";
  } catch {
    // A blocked preference store should not prevent playing.
  }
  applyLanguage(english ? "en" : "nl");
}

export function LanguageSelect({ showLabel = false }: { showLabel?: boolean }) {
  const language = useSyncExternalStore(subscribeLanguage, getLanguage);
  return (
    <label className="languageSelect">
      <Languages size={showLabel ? 19 : 16} aria-hidden />
      {showLabel && tr("Language")}
      <select
        aria-label={tr("Language")}
        value={language}
        onChange={(event) => {
          const next = event.target.value === "en" ? "en" : "nl";
          applyLanguage(next);
          try {
            localStorage.setItem(preference, next);
          } catch {
            // Keep the session preference even if storage is unavailable.
          }
        }}
      >
        <option value="nl" lang="nl">
          Nederlands
        </option>
        <option value="en" lang="en">
          English
        </option>
      </select>
    </label>
  );
}
