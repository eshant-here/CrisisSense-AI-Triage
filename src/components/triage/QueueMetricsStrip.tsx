"use client";

import React from "react";
import { AlertTriangle, Flame, Layers, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui";

export interface QueueSummaryMetrics {
  critical_open: number;
  needs_verification: number;
  verified_locations: number;
  total_open: number;
}

interface QueueMetricsStripProps {
  summary: QueueSummaryMetrics;
  labels: {
    criticalOpen: string;
    needsVerification: string;
    verifiedLocations: string;
    totalOpen: string;
  };
}

/**
 * Compact 4-card control-room KPI strip summarizing open triage counts.
 */
export function QueueMetricsStrip({ summary, labels }: QueueMetricsStripProps) {
  const metrics = [
    {
      key: "critical",
      label: labels.criticalOpen,
      value: summary.critical_open,
      subtitle: "Immediate priority",
      color: "var(--color-error)",
      accent: "Critical" as const,
      Icon: Flame,
    },
    {
      key: "review",
      label: labels.needsVerification,
      value: summary.needs_verification,
      subtitle: "Awaiting sign-off",
      color: "var(--color-warning)",
      accent: "High" as const,
      Icon: AlertTriangle,
    },
    {
      key: "verified",
      label: labels.verifiedLocations,
      value: summary.verified_locations,
      subtitle: "Geocoded & mappable",
      color: "var(--color-success)",
      accent: undefined,
      Icon: ShieldCheck,
    },
    {
      key: "total",
      label: labels.totalOpen,
      value: summary.total_open,
      subtitle: "Active queue stream",
      color: "var(--color-text)",
      iconColor: "var(--color-primary)",
      accent: undefined,
      Icon: Layers,
    },
  ];

  return (
    <section aria-label="Queue summary metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map((m) => {
        const Icon = m.Icon;
        return (
          <Card key={m.key} accent={m.accent} interactive>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
                  {m.label}
                </p>
                <p className="mt-1.5 font-mono-code text-2xl font-bold tabular-nums" style={{ color: m.color }}>
                  {m.value}
                </p>
                <p className="mt-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                  {m.subtitle}
                </p>
              </div>
              <Icon className="h-4 w-4 shrink-0" style={{ color: m.iconColor ?? m.color }} aria-hidden="true" />
            </div>
          </Card>
        );
      })}
    </section>
  );
}
