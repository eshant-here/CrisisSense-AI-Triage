import React from "react";

export type UrgencyAccent = "Critical" | "High" | "Medium" | "Low";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  accent?: UrgencyAccent;
  interactive?: boolean;
}

const ACCENT_MAP: Record<UrgencyAccent, string> = {
  Critical: "var(--color-error)",
  High: "var(--color-warning)",
  Medium: "var(--color-primary)",
  Low: "var(--color-secondary)",
};

export function Card({
  accent,
  interactive = false,
  className = "",
  style,
  children,
  ...props
}: CardProps) {
  const accentColor = accent ? ACCENT_MAP[accent] : undefined;

  return (
    <div
      className={`rounded-[var(--radius-lg)] border p-4 sm:p-5 transition-all ${
        interactive ? "cs-card-3d hover:border-[var(--color-secondary)]" : ""
      } ${className}`}
      style={{
        backgroundColor: "var(--color-surface)",
        borderColor: "var(--color-border)",
        boxShadow: "var(--shadow-sm)",
        borderLeftWidth: accent ? "3px" : "1px",
        borderLeftColor: accentColor ?? "var(--color-border)",
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}
