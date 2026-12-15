import { useEffect, useRef } from "react";
import { date, dismissPaper, money, speed, useGame } from "./store";

export function DailyPaper() {
  const g = useGame();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const paper = dialog.current!;
    paper.showModal();
    return () => paper.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="dailyPaper"
      aria-labelledby="paper-title"
      onCancel={(event) => {
        event.preventDefault();
        dismissPaper();
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div id="paper-title">The Daily Paper</div>
      <div className="edition">
        <span>Valdoria</span>
        <b>Breaking news</b>
        <time>{date(g.day)}</time>
      </div>
      {g.marketNews.headlines
        .filter((item) => item.day === g.day && item.article)
        .map((item, index) => (
          <article key={index}>
            <h2>{item.title}</h2>
            <p>{item.article}</p>
            <div className="quotes">
              {item.moves.split(" · ").map((move) => (
                <span
                  key={move}
                  className={move.includes("+") ? "rise" : "fall"}
                >
                  {move}
                </span>
              ))}
            </div>
            {item.gain !== 0 && (
              <div className="paperGain">
                Impact on your holdings{" "}
                <b>
                  {item.gain > 0 ? "+" : ""}
                  {money(item.gain)}
                </b>
              </div>
            )}
          </article>
        ))}
      <div className="paperActions">
        {speed > 0 && (
          <button onClick={() => dismissPaper(true)}>Stay paused</button>
        )}
        <button onClick={() => dismissPaper()}>
          {speed > 0 ? "Continue at " + speed + "×" : "Close edition"}
        </button>
      </div>
    </dialog>
  );
}
