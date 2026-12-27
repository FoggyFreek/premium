import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { Skull } from "lucide-react";
import datasets from "../../config/tutorial.json";
import { rounded } from "../../lib/format";
import { translator } from "../../lib/i18n";
import type { Lesson } from "../../lib/tutorial/lessons";
import { metric } from "../../lib/tutorial/metrics";
import { sampleDays, type Dataset } from "../../lib/tutorial/play";
import { metricText } from "./metricText";

const tr = translator("tutorial");
const sets = datasets as unknown as Record<string, Dataset>;
const width = 300,
  height = 116,
  edge = 8;

// The recorded outcomes of doing nothing and of following the lesson, with
// the player's own company drawn over them as it happens.
export function LessonChart({
  lesson,
  trace,
}: {
  lesson: Lesson;
  trace: number[];
}) {
  const [at, setAt] = useState<number>();
  const { metric: id, days, without, with: advised } = lesson.compare!;
  const m = metric(id),
    set = sets[lesson.id],
    every = sampleDays(days),
    last = set.with.values.length - 1;
  const base = m.total ? (trace[0] ?? 0) : 0;
  const you = trace.map((v) => v - base);
  const rows = [
    {
      key: "without",
      name: tr(without),
      values: set.without.values,
      ending: set.without.ending,
    },
    {
      key: "with",
      name: tr(advised),
      values: set.with.values,
      ending: set.with.ending,
    },
    { key: "you", name: tr("You"), values: you, ending: "" },
  ];
  const all = rows.flatMap((r) => r.values).concat(m.floor ?? []);
  const low = Math.min(...all),
    high = Math.max(...all),
    span = high - low || 1;
  const x = (i: number) =>
    edge + (Math.min(i, last) / last) * (width - 2 * edge);
  const y = (v: number) =>
    height - edge - ((v - low) / span) * (height - 2 * edge);
  // Lessons often finish before the recorded examples. Compare all three
  // lines on the same sampled day, leaving the longer forecast explorable.
  const shown = at ?? Math.min(you.length - 1, last);
  const reading = (row: (typeof rows)[number]) => {
    if (row.ending && shown >= row.values.length - 1) return tr(row.ending);
    const v = row.values[shown];
    return v === undefined ? "—" : metricText(m, v);
  };
  function move(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const share = ((e.clientX - box.left) / box.width) * width;
    setAt(
      Math.max(
        0,
        Math.min(
          last,
          Math.round(((share - edge) / (width - 2 * edge)) * last),
        ),
      ),
    );
  }
  function key(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(last, shown + step)));
  }
  return (
    <figure className="lessonChart">
      <figcaption>
        <b>{tr(m.label)}</b>
        <span>{tr("Day {0}", rounded(shown * every))}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        tabIndex={0}
        role="img"
        aria-label={tr(
          "{0}. {1}: {2}. {3}: {4}.",
          tr(m.label),
          ...rows.slice(0, 2).flatMap((r) => [r.name, reading(r)]),
        )}
        onPointerMove={move}
        onPointerLeave={() => setAt(undefined)}
        onKeyDown={key}
        onBlur={() => setAt(undefined)}
      >
        {m.floor !== undefined && (
          <line
            className="floor"
            x1={edge}
            x2={width - edge}
            y1={y(m.floor)}
            y2={y(m.floor)}
          />
        )}
        <line
          className="cursor"
          x1={x(shown)}
          x2={x(shown)}
          y1={edge}
          y2={height - edge}
        />
        {rows.map((r) => (
          <g key={r.key} data-line={r.key}>
            <polyline
              points={r.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
            />
            {(r.key === "you" || r.ending) && r.values.length > 0 && (
              <circle
                cx={x(r.values.length - 1)}
                cy={y(r.values.at(-1)!)}
                r="4"
              />
            )}
          </g>
        ))}
      </svg>
      <dl>
        {rows.map((r) => {
          return (
            <div key={r.key} data-line={r.key}>
              <dt>{r.name}</dt>
              <dd>
                {r.ending && shown >= r.values.length - 1 && (
                  <Skull size={13} aria-hidden="true" />
                )}
                {reading(r)}
              </dd>
            </div>
          );
        })}
      </dl>
    </figure>
  );
}
