import React from "react";

interface TelemetryRingProps {
  value: number;
  max: number;
  color: string;
  size?: number;
}

/**
 * Pure-SVG radial percentage ring sized strictly with DESIGN.md semantic tokens.
 */
export function TelemetryRing({ value, max, color, size = 52 }: TelemetryRingProps) {
  const safeMax = Math.max(1, max);
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-surface-subtle)"
          strokeWidth={4.5}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={4.5}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 450ms ease" }}
        />
      </svg>
      <span className="font-mono-code absolute text-[10px] font-bold" style={{ color: "var(--color-text)" }}>
        {pct}%
      </span>
    </div>
  );
}
