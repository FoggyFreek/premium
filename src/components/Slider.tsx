import { useId } from "react";
import { Help } from "./Help";
import { money } from "../lib/format";

export function Slider({
  title,
  info,
  min,
  max,
  value,
  set,
  unit = "",
  step = 1,
}: {
  title: string;
  info?: string;
  min: number;
  max: number;
  value: number;
  set: (n: number) => void;
  unit?: string;
  step?: number;
}) {
  const id = useId();
  const display = unit === "€" ? money(value) : value + unit;
  return (
    <div className="sliderRow">
      <label htmlFor={id}>{title}</label>
      {info && <Help label={title} descriptionId={id + "-help"}>{info}</Help>}
      <b>{display}</b>
      <input
        id={id}
        aria-valuetext={display}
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
