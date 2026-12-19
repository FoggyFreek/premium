import { CarrierText } from "../../components/Carrier";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Radio } from "lucide-react";
import { date, calendarYear } from "../../lib/format";
import { lastDay } from "../../engine/journal";
import type { Game } from "../../engine/model";
import { translator } from "../../lib/i18n";

const tr = translator("news");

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
    const year = String(calendarYear(item.day));
    if (!editions.has(year)) editions.set(year, []);
    editions.get(year)!.push(item);
  }
  const years = [...editions.keys()];
  const year = selected ?? years[0];
  const index = years.indexOf(year);
  const headlines = editions.get(year) ?? [];
  return (
    <>
      <div className="paperTitle">{tr("The Daily Paper")}</div>
      <div className="edition">
        <span>{tr("Valdoria")}</span>
        <h2>{tr("News archive")}</h2>
        <time>{date(lastDay(game))}</time>
      </div>
      {headlines.length ? (
        <>
          <div className="archiveYears">
            <button
              aria-label={tr("Older year")}
              disabled={index === years.length - 1}
              onClick={() => select(years[index + 1])}
            >
              <ChevronLeft size={17} />
            </button>
            <select
              aria-label={tr("Archive year")}
              value={year}
              onChange={(e) => select(e.target.value)}
            >
              {years.map((y) => (
                <option key={y}>{tr(y)}</option>
              ))}
            </select>
            <button
              aria-label={tr("Newer year")}
              disabled={index === 0}
              onClick={() => select(index === 1 ? undefined : years[index - 1])}
            >
              <ChevronRight size={17} />
            </button>
            <span>
              {headlines.length} {tr("of")} {archive.length} {tr("headlines")}
            </span>
          </div>
          <ol
            key={year}
            aria-label={tr("Headlines, newest first")}
            tabIndex={0}
          >
            {headlines.map(({ day, headline, interview }, i) => {
              const stamp = <time>{date(day)}</time>;
              return (
                <li key={headlines.length - i}>
                  {i === 0 ? (
                    <div className="wireLabel">
                      {index === 0 && (
                        <>
                          <Radio size={16} /> {tr("Latest ·")}{" "}
                        </>
                      )}
                      {stamp}
                    </div>
                  ) : (
                    stamp
                  )}
                  <span>
                    <CarrierText>{tr(headline)}</CarrierText>
                    {interview !== undefined && onInterview && (
                      <>
                        {" "}
                        ·{" "}
                        <button
                          style={{ textDecoration: "underline" }}
                          onClick={() => onInterview(interview)}
                        >
                          {tr("Open file")}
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
        <p>{tr("No headlines yet.")}</p>
      )}
    </>
  );
}
