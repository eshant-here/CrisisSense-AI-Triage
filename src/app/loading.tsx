import React from "react";
import { Loader2, ShieldAlert } from "lucide-react";

export default function GlobalLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading CrisisSense workspace"
      className="flex min-h-[calc(100vh-180px)] flex-col items-center justify-center p-6"
    >
      <div
        className="flex w-full max-w-[340px] flex-col items-center gap-4 rounded-[var(--radius-lg)] border p-6 text-center"
        style={{
          backgroundColor: "var(--color-surface)",
          borderColor: "var(--color-border)",
          boxShadow: "var(--shadow-md)",
        }}
      >
        <span
          className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)]"
          style={{
            backgroundColor: "var(--color-primary)",
            color: "#F8FAFC",
          }}
        >
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </span>

        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--color-primary)" }} aria-hidden="true" />
          <p className="text-sm font-semibold" style={{ color: "var(--color-text)" }}>
            Loading Workspace...
          </p>
        </div>

        <div className="cs-shimmer h-1.5 w-full rounded-[var(--radius-full)]" />
      </div>
    </div>
  );
}
