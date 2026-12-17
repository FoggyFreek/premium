import { useState } from "react";
import { ChevronLeft, ChevronRight, Radio } from "lucide-react";
import { date, calendarYear } from "../../lib/format";
import { lastDay } from "../../engine/journal";
import type { Game } from "../../engine/model";

export function NewsArchive({
  game,
  onInterview,
}: {
  game: Game;
  onInterview?: (id: number) => void;
}) {
  const [selected, select] = useState<string>();
  const archive = game.newsArchive;
  const editions = new Map<string, typeof archive>();
  for (let i = archive.length - 1; i >= 0; i--) {
    const item = archive[i];
    const year = item.day === null ? "Undated" : String(calendarYear(item.day));
    if (!editions.has(year)) editions.set(year, []);
    editions.get(year)!.push(item);
  }
  const years = [...editions.keys()];
  const year = selected ?? years[0];
  const index = years.indexOf(year);
  const headlines = editions.get(year) ?? [];
  return (
    <>
      <div className="paperTitle">The Daily Paper</div>
      <div className="edition">
        <span>Valdoria</span>
        <h2>News archive</h2>
        <time>{date(lastDay(game))}</time>
      </div>
      {headlines.length ? (
        <>
          <div className="archiveYears">
            <button
              aria-label="Older year"
              disabled={index === years.length - 1}
              onClick={() => select(years[index + 1])}
            >
              <ChevronLeft size={17} />
            </button>
            <select
              aria-label="Archive year"
              value={year}
              onChange={(e) => select(e.target.value)}
            >
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
            <button
              aria-label="Newer year"
              disabled={index === 0}
              onClick={() => select(index === 1 ? undefined : years[index - 1])}
            >
              <ChevronRight size={17} />
            </button>
            <span>
              {headlines.length} of {archive.length} headlines
            </span>
          </div>
          <ol key={year} aria-label="Headlines, newest first" tabIndex={0}>
            {headlines.map(({ day, headline, interview }, i) => {
              const stamp =
                day === null ? <span>Undated</span> : <time>{date(day)}</time>;
              return (
                <li key={headlines.length - i}>
                  {i === 0 ? (
                    <div className="wireLabel">
                      {index === 0 && (
                        <>
                          <Radio size={16} /> Latest ·{" "}
                        </>
                      )}
                      {stamp}
                    </div>
                  ) : (
                    stamp
                  )}
                  <span>
                    {headline}
                    {interview !== undefined && onInterview && (
                      <>
                        {" "}
                        ·{" "}
                        <button
                          style={{ textDecoration: "underline" }}
                          onClick={() => onInterview(interview)}
                        >
                          Open file
                        </button>
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <p>No headlines yet.</p>
      )}
    </>
  );
}
