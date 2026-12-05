"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  loadingLabel?: string;
  hasError?: boolean;
}

const VARIANT_STYLES: Record<ButtonVariant, React.CSSProperties> = {
  primary: {
    backgroundColor: "var(--color-primary)",
    color: "#F8FAFC",
    borderColor: "transparent",
  },
  secondary: {
    backgroundColor: "var(--color-surface-subtle)",
    color: "var(--color-text)",
    borderColor: "var(--color-border)",
  },
  danger: {
    backgroundColor: "var(--color-error)",
    color: "#F8FAFC",
    borderColor: "transparent",
  },
  ghost: {
    backgroundColor: "transparent",
    color: "var(--color-text)",
    borderColor: "transparent",
  },
};

export function Button({
  variant = "primary",
  isLoading = false,
  loadingLabel,
  hasError = false,
  disabled,
  children,
  className = "",
  style,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || isLoading);

  return (
    <button
      type={props.type ?? "button"}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={`inline-flex h-10 sm:h-10 min-h-[40px] items-center justify-center gap-2 rounded-[var(--radius-md)] border px-4 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
        variant === "primary"
          ? "hover:brightness-110"
          : variant === "danger"
            ? "hover:opacity-90"
            : variant === "secondary"
              ? "hover:border-[var(--color-secondary)]"
              : "hover:bg-[var(--color-surface-subtle)]"
      } ${className}`}
      style={{
        ...VARIANT_STYLES[variant],
        ...(hasError ? { borderColor: "var(--color-error)", borderWidth: "1.5px" } : {}),
        ...style,
      }}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      <span>{isLoading && loadingLabel ? loadingLabel : children}</span>
    </button>
  );
}
