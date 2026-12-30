import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  BookOpenText,
  Calculator,
  ChartNoAxesCombined,
  ChevronRight,
  ExternalLink,
  LibraryBig,
  MapPin,
  Search,
  SearchX,
  X,
} from "lucide-react";
import { getLanguage, translator } from "../../lib/i18n";
import { grouped, money } from "../../lib/format";
import { minutesPerYear, useGame } from "../../stores/game";
import { KitReplays, type OpenTopic } from "./Guide";
import {
  guideEntries,
  locationOf,
  sectionOf,
  sections,
  type Section,
} from "./guideIndex";
import { sources, type GuideEntry } from "./reference";

const tr = translator("fieldGuide");
const icons = {
  KPIs: ChartNoAxesCombined,
  Glossary: LibraryBig,
  "Game rules": BookOpenText,
};

function RatioExample() {
  const amounts = [
    ["Claims", 62],
    ["Expenses", 26],
    ["Profit", 12],
  ] as const;
  return (
    <figure className="fgExample">
      <figcaption>
        {tr("Example per {0} earned", money(100))}
        <strong>{tr("COR")} 88%</strong>
      </figcaption>
      <div aria-hidden="true">
        {amounts.map(([name, value]) => (
          <i key={name} style={{ flex: value }} />
        ))}
      </div>
      <ul>
        {amounts.map(([name, value]) => (
          <li key={name}>
            {tr(name)} <b>{money(value)}</b>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function Article({
  entry,
  read,
  back,
}: {
  entry: GuideEntry;
  read: (name: string) => void;
  back?: () => void;
}) {
  const g = useGame();
  const args = entry.values?.(g, minutesPerYear(g)) ?? [];
  const table = entry.table?.(g);
  const source = entry.source && sources[entry.source][getLanguage()];
  const article = useRef<HTMLElement>(null);
  const followingLink = useRef(false);
  useLayoutEffect(() => {
    article.current!.scrollTop = 0;
    if (followingLink.current) article.current!.focus();
    followingLink.current = false;
  }, [entry]);
  return (
    <article
      ref={article}
      aria-labelledby="fgTitle"
      className="fgArticle"
      tabIndex={0}
    >
      <div className="fgLocation">
        <MapPin size={15} />
        {locationOf(entry)}
        {back && (
          <button
            onClick={() => {
              followingLink.current = true;
              back();
            }}
            aria-label={tr("Previous entry")}
          >
            <ArrowLeft size={15} />
            {tr("Back")}
          </button>
        )}
      </div>
      <h3 id="fgTitle">{tr(entry.title)}</h3>
      <p>{tr(entry.meaning, ...args)}</p>
      {entry.formula && (
        <div className="fgFormula">
          <Calculator size={18} aria-label={tr("Formula")} />
          {tr(entry.formula)}
        </div>
      )}
      {entry.title === "Combined ratio (COR)" && <RatioExample />}
      {table && (
        <table aria-labelledby="fgTitle">
          <thead>
            <tr>
              {table[0].map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.slice(1).map(([row, ...cells], i) => (
              <tr
                key={i}
                className={row.startsWith("= ") ? "fgTotal" : undefined}
              >
                <th scope="row">{row}</th>
                {cells.map((value, column) => (
                  <td key={column}>{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <section className="fgInGame">
        <small>{tr("In PREMIUM")}</small>
        <p>{tr(entry.inGame, ...args)}</p>
      </section>
      {entry.inPractice && (
        <section className="fgInGame fgInPractice">
          <small>{tr("In practice")}</small>
          <p>{tr(entry.inPractice)}</p>
        </section>
      )}
      <section className="fgRelated">
        <small>{tr("Related entries")}</small>
        <div>
          {entry.related.map((title) => (
            <button
              key={title}
              onClick={() => {
                followingLink.current = true;
                read(title);
              }}
            >
              {tr(title)}
              <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
      </section>
      {source && (
        <div className="fgSource">
          {tr("Industry reference")}
          <a href={source[1]} target="_blank" rel="noopener noreferrer">
            {source[0]} <ExternalLink size={13} />
          </a>
        </div>
      )}
    </article>
  );
}

type Page = { section: Section; query: string; title?: string };
export function FieldGuide({
  open,
  close,
}: {
  open: OpenTopic;
  close: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  const [pages, setPages] = useState<Page[]>([{ section: "KPIs", query: "" }]);
  const page = pages.at(-1)!;
  const { section, query } = page;
  const searching = !!query.trim();
  const kit = section === "Kit replays" && !searching;
  const entries = guideEntries(section, query);
  const selected = entries.find((e) => e.title === page.title) ?? entries[0];
  const g = useGame();
  useLayoutEffect(() => {
    input.current?.focus();
  }, []);
  useLayoutEffect(() => {
    current.current?.scrollIntoView?.({ block: "nearest" });
  }, [selected]);
  function browse(section: Section, query = "") {
    setPages([{ section, query }]);
  }
  function select(title: string) {
    setPages([...pages.slice(0, -1), { ...page, title }]);
  }
  function clear() {
    browse(section);
    input.current?.focus();
  }
  function read(title: string) {
    setPages([...pages, { section: sectionOf(title), query: "", title }]);
  }
  const indexLabel = searching
    ? tr("Search results")
    : section === "KPIs"
      ? tr("Key performance indicators")
      : tr(section);
  return (
    <>
      <div className="fgHeading">
        <h2>
          <BookOpen size={24} />
          {tr("Field guide")}
        </h2>
        <span>
          {tr("Balance version")} {g.balanceVersion}
        </span>
        <div className="fgSearch">
          <Search size={17} />
          <input
            ref={input}
            aria-label={tr("Search all entries")}
            placeholder={tr("Search terms, KPIs and rules")}
            value={query}
            onChange={(e) => browse(section, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.preventDefault();
                clear();
              }
              if ((e.key === "ArrowDown" || e.key === "Enter") && selected) {
                e.preventDefault();
                current.current?.focus();
              }
            }}
          />
          {query && (
            <button onClick={clear} aria-label={tr("Clear search")}>
              <X size={16} />
            </button>
          )}
        </div>
        <button className="fgClose" aria-label={tr("Close")} onClick={close}>
          <X size={21} />
        </button>
      </div>
      <div
        className="fgSections"
        role="group"
        aria-label={tr("Field guide sections")}
      >
        {sections.map((name) => {
          const Icon = name === "Kit replays" ? null : icons[name];
          return (
            <button
              key={name}
              aria-pressed={!searching && section === name}
              onClick={() => browse(name)}
            >
              {Icon ? (
                <Icon size={17} />
              ) : (
                <svg width="26" height="24" aria-hidden="true">
                  <use href="#kit-fox" />
                </svg>
              )}
              {tr(name)}
            </button>
          );
        })}
      </div>
      {kit ? (
        <div className="fgKit">
          <KitReplays open={open} />
        </div>
      ) : !selected ? (
        <div className="fgEmpty" role="status">
          <SearchX size={33} />
          <h3>{tr("No matches")}</h3>
          <p>{tr("Try a different term or abbreviation.")}</p>
          <button className="secondary" onClick={() => browse("Glossary")}>
            {tr("Browse glossary")}
          </button>
        </div>
      ) : (
        <div className="fgBody">
          <div className="fgIndex">
            <small role="status">
              {indexLabel}
              <span>{grouped(entries.length)}</span>
            </small>
            <div
              className="fgList"
              role="group"
              aria-label={tr("Choose an entry")}
            >
              {entries.map((entry, i) => {
                const active = entry === selected;
                return (
                  <button
                    key={entry.title}
                    aria-current={active || undefined}
                    ref={active ? current : null}
                    tabIndex={active ? 0 : -1}
                    onClick={() => select(entry.title)}
                    onKeyDown={(e) => {
                      const moves: Record<string, number> = {
                        ArrowUp: i - 1,
                        ArrowDown: i + 1,
                        Home: 0,
                        End: entries.length - 1,
                      };
                      const next = moves[e.key];
                      if (next === undefined) return;
                      e.preventDefault();
                      if (!entries[next]) return;
                      select(entries[next].title);
                      e.currentTarget.parentElement
                        ?.querySelectorAll("button")
                        [next].focus();
                    }}
                  >
                    {tr(entry.title)}
                    {active && <ChevronRight size={16} />}
                  </button>
                );
              })}
            </div>
            <select
              aria-label={tr("Choose an entry")}
              value={selected.title}
              onChange={(e) => select(e.target.value)}
            >
              {entries.map((entry) => (
                <option key={entry.title} value={entry.title}>
                  {tr(entry.title)}
                </option>
              ))}
            </select>
          </div>
          <Article
            entry={selected}
            read={read}
            back={
              pages.length > 1 ? () => setPages(pages.slice(0, -1)) : undefined
            }
          />
        </div>
      )}
    </>
  );
}
