import React from "react";
import { ShieldAlert } from "lucide-react";

export default function GlobalLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading CrisisSense workspace"
      className="flex min-h-[calc(100vh-180px)] flex-col items-center justify-center gap-6 py-12"
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        <div
          aria-hidden="true"
          className="cs-orbit-3d absolute inset-0 rounded-full border-2"
          style={{
            borderColor: "color-mix(in srgb, var(--color-primary) 65%, transparent)",
            borderTopColor: "var(--color-primary)",
            boxShadow: "0 0 24px -4px color-mix(in srgb, var(--color-primary) 45%, transparent)",
          }}
        />
        <div
          aria-hidden="true"
          className="cs-radar-sweep absolute inset-3 rounded-full border border-dashed"
          style={{ borderColor: "color-mix(in srgb, var(--color-primary) 50%, transparent)" }}
        />
        <span
          className="relative flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] border"
          style={{
            background:
              "linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 72%, #000000))",
            borderColor: "color-mix(in srgb, var(--color-primary) 70%, #ffffff)",
            color: "#F8FAFC",
            boxShadow: "0 8px 20px -4px color-mix(in srgb, var(--color-primary) 55%, transparent)",
          }}
        >
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </span>
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-sm font-semibold tracking-wide" style={{ color: "var(--color-text)" }}>
          Loading Tactical Workspace...
        </p>
        <div className="cs-shimmer h-1.5 w-48 rounded-[var(--radius-full)]" />
      </div>
    </div>
  );
}
