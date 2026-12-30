import { getLanguage, translator } from "../../lib/i18n";
import dutch from "../../lib/locales/nl/fieldGuide.json";
import { screenNames } from "../../lib/screens";
import { kpis, terms, rules, type GuideEntry } from "./reference";

const tr = translator("fieldGuide");
const titles: Record<string, string> = dutch;
export const sections = [
  "KPIs",
  "Glossary",
  "Game rules",
  "Kit replays",
] as const;
export type Section = (typeof sections)[number];

export function locationOf(entry: GuideEntry) {
  return tr(
    typeof entry.screen === "number" ? screenNames[entry.screen] : entry.screen,
  );
}

export function sectionOf(title: string): Section {
  if (kpis.some((e) => e.title === title)) return "KPIs";
  if (rules.some((e) => e.title === title)) return "Game rules";
  return "Glossary";
}

function normalise(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function matches(text: string, term: string) {
  return term.length > 3
    ? text.includes(term)
    : text.split(" ").some((word) => word.startsWith(term));
}

// Titles and aliases work in either language. Search the explanation and
// screen name in the language the player is reading.
export function guideEntries(section: Section, search: string) {
  const query = normalise(search);
  const alphabetic = (a: GuideEntry, b: GuideEntry) =>
    tr(a.title).localeCompare(tr(b.title), getLanguage());
  if (!query && search.trim()) return [];
  if (!query) {
    if (section === "KPIs") return kpis;
    if (section === "Game rules") return [...rules].sort(alphabetic);
    if (section === "Kit replays") return [];
    return [...kpis, ...terms].sort(alphabetic);
  }
  const words = query.split(" ");
  return [...kpis, ...terms, ...rules]
    .flatMap((entry) => {
      const names = [entry.title, titles[entry.title] ?? ""].map(normalise);
      const keywords = normalise(entry.keywords ?? "");
      const content = normalise(
        [
          tr(entry.meaning),
          tr(entry.inGame),
          tr(entry.formula ?? ""),
          locationOf(entry),
        ].join(" "),
      );
      const score = names.includes(query)
        ? 0
        : names.some((n) => n.startsWith(query))
          ? 1
          : names.some((n) => n.split(" ").includes(query))
            ? 2
            : [...names, keywords].some((n) => matches(n, query))
              ? 3
              : words.every((w) =>
                    [...names, keywords, content].some((s) => matches(s, w)),
                  )
                ? 4
                : -1;
      return score < 0 ? [] : [{ entry, score }];
    })
    .sort((a, b) => a.score - b.score || alphabetic(a.entry, b.entry))
    .map((x) => x.entry);
}
