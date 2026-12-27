import { Check, Play } from "lucide-react";
import { chapters, lessons } from "../lib/tutorial/lessons";
import { translator } from "../lib/i18n";
import { startLesson, useTutorial } from "../stores/tutorial";
import { ShareBar } from "./Metrics";

const tr = translator("tutorial");

export function LessonPicker({ close }: { close: () => void }) {
  const { done, session } = useTutorial();
  const next = lessons.find((l) => !done.includes(l.id));
  let number = 0;
  return (
    <div className="lessonPicker">
      <div className="lessonProgress">
        <b>
          {done.length}/{lessons.length}
        </b>
        <ShareBar share={done.length / lessons.length} />
      </div>
      {chapters.map((chapter) => (
        <section key={chapter.title}>
          <h3>{tr(chapter.title)}</h3>
          <div>
            {chapter.lessons.map((lesson) => {
              number++;
              const passed = done.includes(lesson.id);
              return (
                <button
                  type="button"
                  key={lesson.id}
                  className={
                    passed ? "lessonDone" : lesson === next ? "lessonNext" : ""
                  }
                  aria-current={session?.lesson === lesson || undefined}
                  title={tr(lesson.goal)}
                  onClick={() => {
                    startLesson(lesson.id);
                    close();
                  }}
                >
                  <span>
                    {passed ? (
                      <Check size={14} aria-label={tr("Completed")} />
                    ) : (
                      number
                    )}
                  </span>
                  {tr(lesson.title)}
                  {lesson === next && <Play size={14} />}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
