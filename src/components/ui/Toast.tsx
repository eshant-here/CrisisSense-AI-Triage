"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastTone = "success" | "warning" | "error" | "info";

export interface ToastProps {
  tone: ToastTone;
  message: string;
  onDismiss: () => void;
  autoDismissMs?: number;
}

const TOAST_STYLES: Record<ToastTone, { bg: string; text: string; border: string }> = {
  success: {
    bg: "var(--color-success-bg)",
    text: "var(--color-success)",
    border: "var(--color-success)",
  },
  warning: {
    bg: "var(--color-warning-bg)",
    text: "var(--color-warning)",
    border: "var(--color-warning)",
  },
  error: {
    bg: "var(--color-error-bg)",
    text: "var(--color-error)",
    border: "var(--color-error)",
  },
  info: {
    bg: "var(--color-surface)",
    text: "var(--color-text)",
    border: "var(--color-primary)",
  },
};

export function Toast({ tone, message, onDismiss, autoDismissMs = 5000 }: ToastProps) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || autoDismissMs <= 0) return;
    const timer = setTimeout(onDismiss, autoDismissMs);
    return () => clearTimeout(timer);
  }, [paused, autoDismissMs, onDismiss]);

  const colors = TOAST_STYLES[tone];
  const Icon = tone === "success" ? CheckCircle2 : tone === "info" ? Info : AlertCircle;

  return (
    <div
      role={tone === "error" || tone === "warning" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="flex w-full max-w-[360px] items-start gap-3 rounded-[var(--radius-md)] border p-3 text-sm font-medium"
      style={{
        backgroundColor: colors.bg,
        color: colors.text,
        borderColor: colors.border,
        boxShadow: "var(--shadow-md)",
      }}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="flex-1">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="rounded-[var(--radius-sm)] p-1 hover:opacity-80"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
