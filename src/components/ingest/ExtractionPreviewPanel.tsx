"use client";

import React from "react";
import { Badge, Card } from "@/components/ui";

export interface ExtractionPreview {
  short_code: string;
  merged_into_existing: boolean;
  masked_text: string;
  needs_human_verification: boolean;
  is_fallback: boolean;
  audit_flags: string[];
  extraction: {
    language: string;
    location: string | null;
    people_count: number | null;
    injuries: string | null;
    resources_needed: string[];
    urgency: string;
    confidence: number;
    reason: string;
  };
}

interface ExtractionPreviewPanelProps {
  title: string;
  isSubmitting: boolean;
  preview: ExtractionPreview | null;
}

const PIPELINE_STAGES = [
  { step: "1", name: "Extractor", desc: "Multilingual & PII-masked entity parser" },
  { step: "2", name: "Prioritizer", desc: "Urgency ranking & weather corroboration" },
  { step: "3", name: "Deduper", desc: "Location-gated report clustering" },
  { step: "4", name: "Planner", desc: "Advisory team & gear recommendations" },
  { step: "5", name: "Auditor", desc: "Hallucination & injection guardrail check" },
] as const;

/**
 * Right-hand live inspection panel for /ingest showing shimmer loading,
 * 5-agent standby overview, or schema-validated extraction output.
 */
export function ExtractionPreviewPanel({
  title,
  isSubmitting,
  preview,
}: ExtractionPreviewPanelProps) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold" style={{ color: "var(--color-text)" }}>
          {title}
        </h2>
        <Badge tone={preview ? "success" : "neutral"}>
          {preview ? "Extracted" : "Standby"}
        </Badge>
      </div>

      {isSubmitting ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Analyzing citizen message">
          <div className="flex items-center gap-2">
            <div className="cs-shimmer h-5 w-20 rounded-[var(--radius-full)]" />
            <div className="cs-shimmer h-5 w-24 rounded-[var(--radius-sm)]" />
          </div>
          <div className="cs-shimmer h-14 w-full rounded-[var(--radius-sm)]" />
          <div className="cs-shimmer h-28 w-full rounded-[var(--radius-sm)]" />
        </div>
      ) : !preview ? (
        <div className="flex flex-col gap-3">
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-text-muted)" }}>
            Submit a message or run Simulate Night to inspect the 5-agent extraction schema, PII masking, and verification flags.
          </p>
          <div
            className="divide-y rounded-[var(--radius-md)] border"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
            }}
          >
            {PIPELINE_STAGES.map((stage) => (
              <div
                key={stage.step}
                className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                style={{ borderColor: "var(--color-border)" }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-code font-bold" style={{ color: "var(--color-primary)" }}>
                    0{stage.step}
                  </span>
                  <span className="font-semibold" style={{ color: "var(--color-text)" }}>
                    {stage.name}
                  </span>
                </div>
                <span className="truncate text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                  {stage.desc}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={preview.extraction.urgency.toLowerCase() as "critical" | "high" | "medium" | "low"}
              pulse={preview.extraction.urgency === "Critical"}
            >
              {preview.extraction.urgency.toUpperCase()}
            </Badge>
            <span className="font-mono-code font-semibold">{preview.short_code}</span>
            {preview.is_fallback && <Badge tone="warning">Fallback Engine</Badge>}
            {preview.needs_human_verification && (
              <Badge tone="warning">Needs Human Verification</Badge>
            )}
          </div>

          <div
            className="rounded-[var(--radius-md)] border p-2.5"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
            }}
          >
            <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
              Masked Text
            </p>
            <p className="mt-1">{preview.masked_text}</p>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div
              className="rounded-[var(--radius-md)] border p-2"
              style={{ backgroundColor: "var(--color-surface-subtle)", borderColor: "var(--color-border)" }}
            >
              <dt style={{ color: "var(--color-text-muted)" }}>Language</dt>
              <dd className="font-mono-code mt-0.5 font-semibold">{preview.extraction.language}</dd>
            </div>
            <div
              className="rounded-[var(--radius-md)] border p-2"
              style={{ backgroundColor: "var(--color-surface-subtle)", borderColor: "var(--color-border)" }}
            >
              <dt style={{ color: "var(--color-text-muted)" }}>Confidence</dt>
              <dd className="font-mono-code mt-0.5 font-semibold">
                {Math.round(preview.extraction.confidence * 100)}%
              </dd>
            </div>
            <div
              className="rounded-[var(--radius-md)] border p-2"
              style={{ backgroundColor: "var(--color-surface-subtle)", borderColor: "var(--color-border)" }}
            >
              <dt style={{ color: "var(--color-text-muted)" }}>Location</dt>
              <dd className="mt-0.5 font-semibold">
                {preview.extraction.location ?? "null (Unknown)"}
              </dd>
            </div>
            <div
              className="rounded-[var(--radius-md)] border p-2"
              style={{ backgroundColor: "var(--color-surface-subtle)", borderColor: "var(--color-border)" }}
            >
              <dt style={{ color: "var(--color-text-muted)" }}>People Count</dt>
              <dd className="mt-0.5 font-semibold">
                {preview.extraction.people_count ?? "null (Unknown)"}
              </dd>
            </div>
          </dl>

          <div>
            <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
              Reason
            </p>
            <p className="mt-1">{preview.extraction.reason}</p>
          </div>

          {preview.audit_flags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {preview.audit_flags.map((flag) => (
                <Badge key={flag} tone="warning">
                  {flag}
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
