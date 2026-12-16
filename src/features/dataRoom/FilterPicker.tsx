import { useState } from "react";
import { ChevronDown, LockKeyhole } from "lucide-react";
import type { FilterDim } from "../../engine/cohorts";
import type { Game } from "../../engine/model";
import { ALL, buckets } from "../../engine/analytics";
import {
  dimFeature,
  dimReady,
  featureProject,
  type Feature,
} from "../../engine/systems";
import { dimLabels } from "./format";

export const lockedTitle = (f: Feature) => "Needs the project " + featureProject(f).name;

export function FilterPicker({ g, dim, selected, change }: {
  g: Game;
  dim: FilterDim;
  selected: number[];
  change: (values: number[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const items = buckets(ALL, dim);
  const ready = dimReady(g, dim);
  const label = dimLabels[dim];
  const names = selected.map(i => items[i].label).join(", ");
  return (
    <div className="roomPicker"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={e => {
        if (e.key === "Escape") {
          setOpen(false);
          e.currentTarget.querySelector("button")?.focus();
        }
      }}>
      <small>{label}</small>
      <button type="button" className="pickerValue" aria-expanded={open}
        aria-label={label + ", " + (names || "All")} disabled={!ready}
        title={ready ? names || "All" : lockedTitle(dimFeature[dim]!)}
        data-active={!!selected.length} onClick={() => setOpen(!open)}>
        {!ready && <LockKeyhole size={13} />}
        <span>{names || "All"}</span><ChevronDown size={14} />
      </button>
      {open && <div className="pickerOptions" role="group" aria-label={label}
        onMouseDown={e => { if (e.target instanceof HTMLLabelElement) e.preventDefault(); }}>
        <button type="button" className="link" onClick={() => change([])}>All {label.toLowerCase()}s</button>
        {dim === "partner" && <button type="button" className="link"
          onClick={() => change(items.slice(1).map(b => b.slot))}>Partner portfolios</button>}
        {items.map(({slot, label}) => (
          <label key={slot}>
            <input type="checkbox" checked={selected.includes(slot)} onChange={() => {
              const next = selected.includes(slot) ? selected.filter(i => i !== slot) : [...selected, slot].sort((a,b) => a-b);
              change(next.length === items.length ? [] : next);
            }} />
            {label}
          </label>
        ))}
      </div>}
    </div>
  );
}
