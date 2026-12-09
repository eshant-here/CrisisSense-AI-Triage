"use client";

import React from "react";
import Link from "next/link";
import { Eye, Radio } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { EditableIncident } from "@/components/incident/EditIncidentModal";
import { EarlyWarningStrip, EarlyWarningZone } from "@/components/triage/EarlyWarningStrip";
import { QueueIncident } from "@/components/triage/QueueIncidentCard";
import { TelemetryRing } from "@/components/triage/TelemetryRing";

interface FocusedInspectorPanelProps {
  focusedIncident: QueueIncident | null;
  totalDisplayed: number;
  urgencyCounts: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  earlyZones: EarlyWarningZone[];
  onEdit: (incident: EditableIncident) => void;
}

/**
 * Sticky right-hand tactical briefing panel showing focused incident telemetry,
 * urgency breakdown bar, and compact early-warning surge alerts.
 */
export function FocusedInspectorPanel({
  focusedIncident,
  totalDisplayed,
  urgencyCounts,
  earlyZones,
  onEdit,
}: FocusedInspectorPanelProps) {
  return (
    <aside className="flex flex-col gap-4 lg:col-span-4 lg:sticky lg:top-[108px]">
      {focusedIncident && (
        <Card accent={focusedIncident.urgency as "Critical" | "High" | "Medium" | "Low"}>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4" style={{ color: "var(--color-primary)" }} aria-hidden="true" />
                <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--color-text)" }}>
                  Focused Inspector
                </h2>
              </div>
              <span className="font-mono-code text-xs font-bold" style={{ color: "var(--color-primary)" }}>
                {focusedIncident.short_code}
              </span>
            </div>

            <div
              className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border p-3"
              style={{
                backgroundColor: "var(--color-surface-subtle)",
                borderColor: "var(--color-border)",
              }}
            >
              <div>
                <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
                  Priority Severity Score
                </p>
                <p className="mt-0.5 text-lg font-bold" style={{ color: "var(--color-text)" }}>
                  {focusedIncident.urgency} Tier
                </p>
                <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                  Confidence: {Math.round(focusedIncident.confidence * 100)}% &bull; {focusedIncident.duplicate_count} report(s)
                </p>
              </div>
              <TelemetryRing
                value={focusedIncident.severity_score}
                max={100}
                size={64}
                color={
                  focusedIncident.urgency === "Critical"
                    ? "var(--color-error)"
                    : focusedIncident.urgency === "High"
                      ? "var(--color-warning)"
                      : "var(--color-primary)"
                }
              />
            </div>

            <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>
              <span className="font-semibold" style={{ color: "var(--color-text)" }}>
                Verified Coordinates:{" "}
              </span>
              {focusedIncident.location_verified ?? focusedIncident.location_raw ?? "Unverified / Missing"}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href={`/incidents/${focusedIncident.id}`}
                className="cs-btn-3d inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--color-primary)",
                  borderColor: "transparent",
                  color: "#F8FAFC",
                }}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                5-Agent Trace
              </Link>
              <Button variant="secondary" onClick={() => onEdit(focusedIncident)}>
                Quick Edit
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
              Queue Urgency Distribution
            </h2>
            <span className="font-mono-code text-xs font-semibold tabular-nums" style={{ color: "var(--color-text)" }}>
              {totalDisplayed} shown
            </span>
          </div>
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-[var(--radius-full)]"
            style={{ backgroundColor: "var(--color-surface-subtle)" }}
          >
            {urgencyCounts.critical > 0 && (
              <div
                style={{
                  width: `${(urgencyCounts.critical / Math.max(1, totalDisplayed)) * 100}%`,
                  backgroundColor: "var(--color-error)",
                }}
              />
            )}
            {urgencyCounts.high > 0 && (
              <div
                style={{
                  width: `${(urgencyCounts.high / Math.max(1, totalDisplayed)) * 100}%`,
                  backgroundColor: "var(--color-warning)",
                }}
              />
            )}
            {urgencyCounts.medium > 0 && (
              <div
                style={{
                  width: `${(urgencyCounts.medium / Math.max(1, totalDisplayed)) * 100}%`,
                  backgroundColor: "var(--color-primary)",
                }}
              />
            )}
            {urgencyCounts.low > 0 && (
              <div
                style={{
                  width: `${(urgencyCounts.low / Math.max(1, totalDisplayed)) * 100}%`,
                  backgroundColor: "var(--color-success)",
                }}
              />
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs" style={{ color: "var(--color-text-muted)" }}>
            <span>Critical: {urgencyCounts.critical}</span>
            <span>High: {urgencyCounts.high}</span>
            <span>Medium: {urgencyCounts.medium}</span>
            <span>Low: {urgencyCounts.low}</span>
          </div>
        </div>
      </Card>

      <EarlyWarningStrip zones={earlyZones} layout="compact" />
    </aside>
  );
}
