import { createContext, type ComponentProps, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

// Keep map selection and drafts local while placing their controls in the sidebar.
export const ActionSlot = createContext<HTMLDivElement | null>(null);

export function Toolbar({
  label,
  children,
  ...props
}: ComponentProps<"nav"> & {
  label: string;
}) {
  return (
    <nav aria-label={label} {...props}>
      {children}
    </nav>
  );
}

export function ToolbarButton({
  icon: Icon,
  label,
  caption = label,
  hint,
  children,
  className = "",
  ...props
}: ComponentProps<"button"> & {
  icon: LucideIcon;
  label: string;
  caption?: string;
  hint?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={("navDestination " + className).trim()}
      aria-label={label}
      {...props}
    >
      <Icon />
      <span>
        {caption}
        {hint}
      </span>
      {children}
    </button>
  );
}
