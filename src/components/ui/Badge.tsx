import React from "react";

export type BadgeTone = "critical" | "high" | "medium" | "low" | "success" | "warning" | "error" | "neutral";

const TONE_MAP: Record<BadgeTone, { bg: string; text: string; border: string }> = {
  critical: {
    bg: "var(--color-error-bg)",
    text: "var(--color-error)",
    border: "var(--color-error)",
  },
  error: {
    bg: "var(--color-error-bg)",
    text: "var(--color-error)",
    border: "var(--color-error)",
  },
  high: {
    bg: "var(--color-warning-bg)",
    text: "var(--color-warning)",
    border: "var(--color-warning)",
  },
  warning: {
    bg: "var(--color-warning-bg)",
    text: "var(--color-warning)",
    border: "var(--color-warning)",
  },
  medium: {
    bg: "var(--color-surface-subtle)",
    text: "var(--color-primary)",
    border: "var(--color-primary)",
  },
  low: {
    bg: "var(--color-surface-subtle)",
    text: "var(--color-text-muted)",
    border: "var(--color-border)",
  },
  success: {
    bg: "var(--color-success-bg)",
    text: "var(--color-success)",
    border: "var(--color-success)",
  },
  neutral: {
    bg: "var(--color-surface-subtle)",
    text: "var(--color-text-muted)",
    border: "var(--color-border)",
  },
};

export interface BadgeProps {
  tone?: BadgeTone;
  pulse?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ tone = "neutral", pulse = false, children, className = "" }: BadgeProps) {
  const colors = TONE_MAP[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-semibold ${className}`}
      style={{
        backgroundColor: colors.bg,
        color: colors.text,
        borderColor: colors.border,
      }}
    >
      {pulse && (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span
            className="cs-beacon-ring absolute inline-flex h-full w-full rounded-full"
            style={{ backgroundColor: colors.text }}
          />
          <span
            className="relative inline-flex h-2 w-2 rounded-full"
            style={{ backgroundColor: colors.text }}
          />
        </span>
      )}
      {children}
    </span>
  );
}
