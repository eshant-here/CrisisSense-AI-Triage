"use client";

import React, { useId } from "react";
import { Loader2 } from "lucide-react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
  isLoading?: boolean;
}

export function Input({
  label,
  error,
  helperText,
  isLoading = false,
  disabled,
  className = "",
  id,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descId = `${inputId}-desc`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium" style={{ color: "var(--color-text)" }}>
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={inputId}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-busy={isLoading || undefined}
          aria-describedby={error || helperText ? descId : undefined}
          className={`h-10 w-full rounded-[var(--radius-md)] border px-3 text-base transition-colors placeholder:text-[var(--color-text-muted)] hover:border-[var(--color-secondary)] disabled:cursor-not-allowed disabled:opacity-55 ${
            isLoading ? "pr-9" : ""
          } ${className}`}
          style={{
            backgroundColor: disabled ? "var(--color-background)" : "var(--color-surface-subtle)",
            borderColor: error ? "var(--color-error)" : "var(--color-border)",
            borderWidth: error ? "1.5px" : "1px",
            color: "var(--color-text)",
          }}
          {...props}
        />
        {isLoading && (
          <Loader2
            className="pointer-events-none absolute right-3 h-4 w-4 animate-spin"
            style={{ color: "var(--color-text-muted)" }}
            aria-hidden="true"
          />
        )}
      </div>
      {error ? (
        <p id={descId} className="text-xs font-medium" style={{ color: "var(--color-error)" }}>
          {error}
        </p>
      ) : helperText ? (
        <p id={descId} className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
