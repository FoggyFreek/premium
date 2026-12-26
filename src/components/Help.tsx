import { Info, type LucideIcon } from "lucide-react";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { translator } from "../lib/i18n";

const tr = translator("common");

export function Help({
  label,
  icon: Icon = Info,
  value,
  children,
  descriptionId,
}: {
  label: string;
  icon?: LucideIcon;
  value?: string;
  children: ReactNode;
  descriptionId?: string;
}) {
  const generated = useId();
  const id = descriptionId ?? generated;
  const trigger = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"hover" | "focus" | "pinned" | null>(null);

  useLayoutEffect(() => {
    if (!mode) return;
    const button = trigger.current!;
    const tip = bubble.current!;
    function position() {
      const { innerWidth, innerHeight } = window;
      const rect = button.getBoundingClientRect();
      const left = rect.left + rect.width / 2 - tip.offsetWidth / 2;
      tip.style.left =
        Math.max(8, Math.min(left, innerWidth - tip.offsetWidth - 8)) + "px";
      const below = rect.bottom + 6;
      tip.style.top =
        (below + tip.offsetHeight < innerHeight - 8
          ? below
          : Math.max(8, rect.top - tip.offsetHeight - 6)) + "px";
    }
    function dismiss(event: Event) {
      if (
        !tip.contains(event.target as Node) &&
        !button.contains(event.target as Node)
      )
        setMode(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setMode(null);
      }
    }
    position();
    window.addEventListener("resize", position);
    document.addEventListener("scroll", dismiss, true);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", dismiss, true);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape, true);
    };
  }, [mode, children]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="gameHelp"
        aria-label={tr("About {0}", label) + (value ? " " + value : "")}
        aria-expanded={!!mode}
        aria-describedby={mode ? id : undefined}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse" && !mode) setMode("hover");
        }}
        onPointerLeave={() => {
          if (mode === "hover") setMode(null);
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) setMode("focus");
        }}
        onClick={() => setMode(mode === "pinned" ? null : "pinned")}
        onBlur={() => setMode(null)}
      >
        <Icon size={16} />
        {value}
      </button>
      {mode &&
        createPortal(
          <div ref={bubble} role="tooltip" className="gameTip" id={id}>
            {children}
          </div>,
          trigger.current?.closest("dialog") ?? document.body,
        )}
      {!mode && descriptionId && (
        <span hidden id={id}>
          {children}
        </span>
      )}
    </>
  );
}
