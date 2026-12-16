import { useId } from "react";
import { Help } from "./Help";

export function Toggle({
  title,
  info,
  value,
  set,
}: {
  title: string;
  info?: string;
  value: boolean;
  set: (n: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="option ruleRow">
      <label htmlFor={id}>{title}</label>
      {info && <Help label={title}>{info}</Help>}
      <input
        id={id}
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
    </div>
  );
}
