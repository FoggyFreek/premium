import { memo } from "react";
import type { PublicEra } from "../../engine/eraResearch";

// Two-colour woodcut for the page heading. Only the public subjects of the
// selected story determine the illustration.
export const ArchivePrint = memo(function ArchivePrint({ era }: { era?: PublicEra }) {
  const weather = era?.families.some((f) => f === "hail" || f === "storm" || f === "flood");
  const travel = era?.families.some((f) => f === "travelIncident" || f === "travelDisruption");
  const road = era?.families.includes("collision");
  const ink = "#304e47",
    paper = "#f4e8cc";
  return (
    <svg className="archivePrint" viewBox="0 0 400 180" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <defs>
        <pattern
          id="archiveHatch"
          width="3"
          height="3"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path stroke={ink} d="M0 0v3" strokeWidth="1.5" />
        </pattern>
        <g id="archivePine" fill={ink}>
          <path d="M0 0L-5 15l3-1-6 10 5-2-8 12 9-3v6h3v-6l9 3-7-12 5 2-6-10 3 1Z" />
          <path d="M0 8l-1 5m1 1-3 6m2 2-4 6" stroke={paper} strokeWidth=".8" />
        </g>
      </defs>
      <circle cx="288" cy="55" r="37" fill={weather ? "#a3aba1" : "#c07a42"} />
      <g stroke={ink} fill="none" strokeWidth=".7">
        {Array.from({ length: 19 }, (_, i) => (
          <path
            key={i}
            opacity=".45"
            d={"M" + (50 + ((13 * i) % 58)) + " " + (23 + i * 4) + "h" + (278 + ((i * 17) % 43))}
          />
        ))}
        <path
          d="M100 48q8-2 12 3 3-8 14-9m4 11q6-2 9 2 3-7 11-7m155-18q6-2 10 3 3-7 11-8"
          strokeWidth="1.7"
        />
      </g>
      {travel && (
        <path
          transform="translate(193 32) rotate(-17)"
          fill={ink}
          d="m-20-9 10 5h10l-13-15h6L9-4q22 0 20 4Q26 3 8 3L-9 18h-6L-1 3h-11l-9 4h-3l5-8-4-8Z"
        />
      )}
      <path
        fill={paper}
        stroke={ink}
        d="M8 106 64 79 82 90 134 63 155 79 186 45 234 88 261 65 288 79 343 42 356 54 375 45 420 75V143H8Z"
      />
      <path
        fill="url(#archiveHatch)"
        d="m60 85 75-22-9 16 21-4 10 7 28-37-4 18 10-4 16 25-2-15 33 23 23-26-12 26 40-12 54-38-16 29 24-13-7 19 32-31-3 20 27-9v68H70Z"
      />
      <path fill="#879789" stroke={ink} d="M15 111q71-57 190-8 76-36 212-24v60H15Z" />
      <path fill="url(#archiveHatch)" d="M20 111q67-32 160-5t121-1q55-33 113-23v70H20Z" />
      <g stroke={ink} fill={paper}>
        <path d="M198 113V72h6V60l5-27 5 27v12h6v41Zm6-53h10m-13 12h16" />
        <circle cx="209" cy="80" r="4" />
        <path fill={ink} d="m209 33 5 27h-5Zm-4 32h2v5h-2zm6 0h2v5h-2z" />
        {Array.from({ length: 13 }, (_, i) => (
          <g key={i} transform={"translate(" + (90 + i * 18) + " " + (85 + ((i * 17) % 19)) + ")"}>
            <path d="M0 27V0l8-8 8 8v27Z" />
            <path fill={ink} d="M8-8h14l7 8H16Z" />
            <path fill="url(#archiveHatch)" d="M16 0h13v22H16Z" />
            <path d="M4 3v4m4-4v4m4-4v4m-8 4v4m4-4v4m4-4v4" strokeWidth="2" />
          </g>
        ))}
      </g>
      <path fill={ink} d="M16 110Q117 91 169 118Q293 94 400 106V143H16Z" />
      <path fill={paper} stroke={ink} d="M0 140Q90 135 205 138T400 130V180H0Z" />
      {Array.from({ length: 49 }, (_, i) => (
        <path
          key={i}
          stroke={ink}
          opacity=".8"
          strokeWidth=".7"
          d={"M" + (68 + ((i * 101) % 294)) + " " + (142 + ((i * 7) % 36)) + "h" + (11 + ((i * 23) % 40))}
        />
      ))}
      <path
        fill={paper}
        stroke={ink}
        strokeWidth="2"
        d="M42 146v-28h340v28h-9q-26-43-52 0h-9q-26-43-52 0h-9q-26-43-52 0h-9q-26-43-52 0h-9q-26-43-52 0Z"
      />
      <path stroke={ink} d="M45 121h340M42 116h340" />
      {road && (
        <g fill={ink} transform="translate(238 112)">
          <path d="M-14 3v-5l6-1 3-6h10l5 6 6 1v5Z" />
          <circle cx="-8" cy="3" r="2" />
          <circle cx="9" cy="3" r="2" />
        </g>
      )}
      <path fill={ink} d="M400 89Q375 129 321 150l-63 30h142ZM33 117q51 12 158 63H0Z" />
      {[55, 74, 95, 111, 335, 352, 368, 391].map((x, i) => (
        <use
          key={x}
          href="#archivePine"
          transform={
            "translate(" +
            x +
            " " +
            (140 - 37 * (1 + (i % 4) * 0.45)) +
            ") scale(" +
            (1 + (i % 4) * 0.45) +
            ")"
          }
        />
      ))}
      {weather && (
        <path
          fill="url(#archiveHatch)"
          d="M76 40Q79 20 108 27Q112 0 139 16Q175-3 199 40ZM266 34Q278 5 296 19Q322-12 342 10Q370 0 395 34Z"
        />
      )}
    </svg>
  );
});
