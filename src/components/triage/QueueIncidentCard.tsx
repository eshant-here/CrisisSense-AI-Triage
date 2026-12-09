"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  MapPin,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { EditableIncident } from "@/components/incident/EditIncidentModal";

export interface QueueIncident extends EditableIncident {
  severity_score: number;
  status: string;
  verification_status: string;
  needs_human_verification: boolean;
  detected_language: string;
  is_location_verified: boolean;
  resources_needed: string[];
  confidence: number;
  duplicate_count: number;
  is_fallback_generated: boolean;
  latest_masked_text: string;
  injection_flagged: boolean;
  created_at: string;
}

interface QueueIncidentCardProps {
  incident: QueueIncident;
  rank: number;
  isFocused: boolean;
  isMutating: boolean;
  labels: {
    inspectTrace: string;
    confirm: string;
    edit: string;
    reject: string;
  };
  onSelect: () => void;
  onQuickAction: (incident: QueueIncident, actionType: "CONFIRM" | "REJECT") => void;
  onEdit: (incident: EditableIncident) => void;
}

/**
 * Single ranked priority incident card displaying masked text, rationale,
 * structured entity metadata, and operator verification actions.
 */
export function QueueIncidentCard({
  incident: inc,
  rank,
  isFocused,
  isMutating,
  labels,
  onSelect,
  onQuickAction,
  onEdit,
}: QueueIncidentCardProps) {
  const isAlreadyConfirmed =
    inc.verification_status === "CONFIRMED" && !inc.needs_human_verification;
  const displayLocation = inc.location_verified ?? inc.location_raw;

  return (
    <Card
      accent={inc.urgency as "Critical" | "High" | "Medium" | "Low"}
      interactive
      onClick={onSelect}
      style={
        isFocused
          ? { outline: "2px solid var(--color-primary)", outlineOffset: "2px" }
          : undefined
      }
    >
      <div className="flex flex-col gap-3.5">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={inc.urgency.toLowerCase() as "critical" | "high" | "medium" | "low"}
              pulse={inc.urgency === "Critical"}
            >
              {inc.urgency.toUpperCase()}
            </Badge>
            <span className="font-mono-code text-sm font-bold" style={{ color: "var(--color-text)" }}>
              #{rank} &middot; {inc.short_code}
            </span>
            <span className="font-mono-code text-xs" style={{ color: "var(--color-text-muted)" }}>
              {inc.detected_language}
            </span>
            {inc.duplicate_count > 1 && (
              <Badge tone="neutral">
                <Copy className="h-3 w-3" aria-hidden="true" />
                {inc.duplicate_count} merged
              </Badge>
            )}
            {inc.is_fallback_generated && <Badge tone="warning">Fallback Engine</Badge>}
            {inc.injection_flagged && (
              <Badge tone="error">
                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                Injection Flagged
              </Badge>
            )}
          </div>

          {inc.needs_human_verification ? (
            <Badge tone="warning">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Needs human verification
            </Badge>
          ) : (
            <Badge tone="success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {inc.verification_status}
            </Badge>
          )}
        </div>

        {/* Citizen Quote */}
        <p className="text-base font-medium leading-relaxed" style={{ color: "var(--color-text)" }}>
          &ldquo;{inc.latest_masked_text}&rdquo;
        </p>

        {/* Mandatory Rationale */}
        <p
          className="border-l-2 pl-3 text-sm"
          style={{
            borderColor: "var(--color-primary)",
            color: "var(--color-text-muted)",
          }}
        >
          <span className="font-semibold" style={{ color: "var(--color-text)" }}>
            Reason:{" "}
          </span>
          {inc.reason}
        </p>

        {/* Hairline-Divided Structured Metadata Row */}
        <div
          className="grid grid-cols-2 divide-y rounded-[var(--radius-md)] border text-xs sm:grid-cols-4 sm:divide-x sm:divide-y-0"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
          }}
        >
          <div className="px-3 py-2" style={{ borderColor: "var(--color-border)" }}>
            <span className="block text-[10px] font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
              Location
            </span>
            <span className="mt-0.5 inline-flex items-center gap-1 font-semibold" style={{ color: "var(--color-text)" }}>
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              {displayLocation ? (
                <span className="truncate">{displayLocation}</span>
              ) : (
                <span style={{ color: "var(--color-warning)" }}>Unknown</span>
              )}
            </span>
          </div>

          <div className="px-3 py-2" style={{ borderColor: "var(--color-border)" }}>
            <span className="block text-[10px] font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
              People / Conf.
            </span>
            <span className="font-mono-code mt-0.5 inline-flex items-center gap-1 font-semibold tabular-nums" style={{ color: "var(--color-text)" }}>
              <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
              {inc.people_count ?? "?"} &bull; {Math.round(inc.confidence * 100)}%
            </span>
          </div>

          <div className="px-3 py-2" style={{ borderColor: "var(--color-border)" }}>
            <span className="block text-[10px] font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
              Severity
            </span>
            <div className="mt-1 flex items-center gap-2">
              <div
                className="h-1.5 flex-1 overflow-hidden rounded-[var(--radius-full)]"
                style={{ backgroundColor: "var(--color-surface)" }}
              >
                <div
                  className="h-full rounded-[var(--radius-full)]"
                  style={{
                    width: `${Math.min(100, Math.max(8, inc.severity_score))}%`,
                    backgroundColor:
                      inc.urgency === "Critical"
                        ? "var(--color-error)"
                        : inc.urgency === "High"
                          ? "var(--color-warning)"
                          : inc.urgency === "Medium"
                            ? "var(--color-primary)"
                            : "var(--color-success)",
                  }}
                />
              </div>
              <span className="font-mono-code font-bold tabular-nums" style={{ color: "var(--color-text)" }}>
                {inc.severity_score}
              </span>
            </div>
          </div>

          <div className="px-3 py-2" style={{ borderColor: "var(--color-border)" }}>
            <span className="block text-[10px] font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
              Injuries
            </span>
            <span
              className="mt-0.5 block truncate font-semibold"
              style={{ color: inc.injuries_summary ? "var(--color-error)" : "var(--color-text-muted)" }}
            >
              {inc.injuries_summary ?? "None reported"}
            </span>
          </div>
        </div>

        {inc.resources_needed.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
              Resources:
            </span>
            {inc.resources_needed.map((res) => (
              <Badge key={res} tone="neutral">
                {res}
              </Badge>
            ))}
          </div>
        )}

        {/* Actions Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
          style={{ borderColor: "var(--color-border)" }}
        >
          <Link
            href={`/incidents/${inc.id}`}
            className="cs-btn-3d inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-sm font-medium"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
              color: "var(--color-text)",
            }}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            {labels.inspectTrace}
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {!isAlreadyConfirmed && (
              <Button
                variant="secondary"
                disabled={isMutating}
                isLoading={isMutating}
                onClick={() => onQuickAction(inc, "CONFIRM")}
              >
                {labels.confirm}
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={isMutating}
              onClick={() => onEdit(inc)}
            >
              {labels.edit}
            </Button>
            <Button
              variant="danger"
              disabled={isMutating}
              onClick={() => onQuickAction(inc, "REJECT")}
            >
              {labels.reject}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
