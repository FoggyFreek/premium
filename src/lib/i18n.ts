import { nl } from "./locales/nl";

export type Language = "en" | "nl";
let language: Language = "en";
export const getLanguage = () => language;
export const numberLocale = () => (language === "nl" ? "nl-NL" : "en-GB");
export const currencyLocale = () => (language === "nl" ? "nl-NL" : "en-IE");
const listeners = new Set<() => void>();
export function subscribeLanguage(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function setLanguage(next: Language) {
  language = next;
  for (const listener of listeners) listener();
}

// English source messages double as the fallback. Some strings, such as
// headlines and journal entries, have already been interpolated in saved games.
// Match those with the same templates that we use for new UI messages.
type Catalog = Record<string, string>;
const slot = /\{(\w+)\}/g;
function templates(catalog: Catalog) {
  return Object.entries(catalog)
    .flatMap(([key, target]) => {
      const names = Array.from(key.matchAll(slot), (m) => m[1]);
      if (!names.length) return [];
      const parts = key.split(/\{\w+\}/);
      const weight = parts.join("").length;
      if (!weight) return [];
      return [{ key, names, parts, target, weight }];
    })
    .sort((a, b) => b.weight - a.weight);
}
type Pattern = ReturnType<typeof templates>[number];

// Consume literals in order without regex backtracking over player data.
function match(text: string, { parts, names }: Pattern) {
  if (!text.startsWith(parts[0]) || !text.endsWith(parts.at(-1)!)) return;
  let start = parts[0].length;
  const args: Record<string, string> = Object.create(null);
  for (let i = 0; i < names.length; i++) {
    const literal = parts[i + 1];
    const end =
      i === names.length - 1
        ? text.length - literal.length
        : text.indexOf(literal, start);
    if (end < start) return;
    const value = text.slice(start, end);
    if (names[i] in args && args[names[i]] !== value) return;
    args[names[i]] = value;
    start = end + literal.length;
  }
  return args;
}

const { stories, ...modules } = nl;
const messages: Catalog = Object.assign(
  Object.create(null),
  ...Object.values(modules),
  nl.common,
);
const storyPatterns = templates(stories);
const patterns = templates(messages);
const engineKeys = new Set(
  Object.entries(modules)
    .filter(([name]) => name.startsWith("engine_"))
    .flatMap(([, catalog]) => Object.keys(catalog)),
);

// Persisted reports use English decimal and grouping separators. Only convert
// captured numbers from engine templates. UI arguments already use Intl.
function engineValue(value: string) {
  const match = /^(€?)([+−-]?\d{1,3}(?:,\d{3})+|[+−-]?\d+)(\.\d+)?$/.exec(
    value,
  );
  if (!match) return value;
  return (
    (match[1] ? "€ " : "") +
    match[2].replaceAll(",", ".") +
    (match[3]?.replace(".", ",") ?? "")
  );
}
const separators = [
  / · /,
  / › /,
  / — /,
  / → /,
  / \| /,
  /(?<=[.!?]) (?=[A-Z])/,
  /, /,
];
const lowercase = new Map(
  Object.entries(messages).map(([k, v]) => [k.toLowerCase(), v.toLowerCase()]),
);
function render(
  text: string,
  local: Catalog,
  candidates: Pattern[],
  depth = 0,
): string {
  const key = text.trim();
  if (!key || depth > 7) return text;
  const direct = Object.hasOwn(local, key) ? local[key] : messages[key];
  if (direct !== undefined) return text.replace(key, () => direct);
  if (!/[a-zA-Z]/.test(key)) return text;
  const nested = (s: string) => render(s, local, candidates, depth + 1);
  for (const pattern of candidates) {
    if (pattern.weight > key.length) continue;
    const args = match(key, pattern);
    if (!args) continue;
    const target = Object.hasOwn(local, pattern.key)
      ? local[pattern.key]
      : pattern.target;
    const value = target.replace(slot, (_, name) => {
      const arg = args[name];
      return nested(engineKeys.has(pattern.key) ? engineValue(arg) : arg);
    });
    return text.replace(key, () => value);
  }
  const lower = lowercase.get(key);
  if (lower) return text.replace(key, () => lower);
  for (const separator of separators) {
    const delimiter = key.match(separator)?.[0];
    if (delimiter)
      return text.replace(key, () =>
        key.split(delimiter).map(nested).join(delimiter),
      );
  }
  return text;
}

// A feature may have many panels. Share its compiled patterns and bounded
// cache between them, including the larger interview catalog.
const translators = new Map<
  keyof typeof nl,
  ReturnType<typeof createTranslator>
>();
export function translator(module: keyof typeof nl) {
  let translate = translators.get(module);
  if (!translate) {
    translate = createTranslator(module);
    translators.set(module, translate);
  }
  return translate;
}

// Translate only presentation strings, preserving React nodes, numbers,
// conditional false values and optional accessibility attributes.
function createTranslator(module: keyof typeof nl) {
  const narrative = module === "claims" || module === "stories";
  const local: Catalog = narrative ? { ...stories, ...nl[module] } : nl[module];
  const candidates = narrative ? [...storyPatterns, ...patterns] : patterns;
  const cache = new Map<string, string>();
  function translate<T>(
    value: T,
    ...args: (string | number)[]
  ): T extends string ? string : T;
  function translate(value: unknown, ...args: (string | number)[]) {
    if (typeof value !== "string") return value;
    let result = value;
    if (language === "nl") {
      const known = cache.get(value);
      if (known !== undefined) result = known;
      else {
        result = render(value, local, candidates);
        if (cache.size >= 1024) cache.clear();
        cache.set(value, result);
      }
    }
    return args.length
      ? result.replace(slot, (_, i) => String(args[Number(i)]))
      : result;
  }
  return translate;
}
