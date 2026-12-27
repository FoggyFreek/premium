import { useId, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { Help } from "./Help";
import { money } from "../lib/format";
import { translator } from "../lib/i18n";

const tr = translator("common");

export function Slider({
  title,
  label,
  info,
  min,
  max,
  value,
  set,
  unit = "",
  step = 1,
  resetValue,
}: {
  title: string;
  label?: ReactNode;
  info?: string;
  min: number;
  max: number;
  value: number;
  set: (n: number) => void;
  unit?: string;
  step?: number;
  resetValue?: number;
}) {
  const id = useId();
  const format = (n: number) => (unit === "€" ? money(n) : n + unit);
  const display = format(value);
  return (
    <div className="sliderRow">
      <label htmlFor={id}>{label ?? title}</label>
      {info && (
        <Help label={title} descriptionId={id + "-help"}>
          {info}
        </Help>
      )}
      <b>{tr(display)}</b>
      {resetValue !== undefined && (
        <button
          type="button"
          className="sliderReset"
          aria-label={tr("Reset {0} to default", title)}
          title={tr(`Reset to default (${format(resetValue)})`)}
          disabled={value === resetValue}
          onClick={() => set(resetValue)}
        >
          <RotateCcw size={13} />
        </button>
      )}
      <input
        id={id}
        aria-label={label ? title : undefined}
        aria-valuetext={tr(display)}
        aria-describedby={info ? id + "-help" : undefined}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </div>
  );
}
