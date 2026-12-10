"use client";

import React from "react";
import { ShieldAlert } from "lucide-react";
import { Badge, Card } from "@/components/ui";

export interface ResourceSuggestionItem {
  id: string;
  priorityRank: number;
  teamType: string;
  resourceItems: string[];
  rationale: string;
  advisoryOnly: boolean;
}

interface SuggestionsPanelProps {
  suggestions: ResourceSuggestionItem[];
}

/**
 * Advisory-only team and equipment recommendations panel with explicit non-dispatch guardrail.
 */
export function SuggestionsPanel({ suggestions }: SuggestionsPanelProps) {
  return (
    <Card>
      <h2 className="mb-3 text-lg font-semibold">
        Advisory Team &amp; Resource Suggestions
      </h2>
      <div
        className="mb-3 flex items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-xs font-semibold"
        style={{
          backgroundColor: "var(--color-warning-bg)",
          borderColor: "var(--color-warning)",
          color: "var(--color-warning)",
        }}
      >
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        Advisory Only &mdash; Never Auto-Dispatched. Operator confirmation required.
      </div>

      {suggestions.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
          No team suggestions generated for this incident.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {suggestions.map((s) => (
            <div
              key={s.id}
              className="cs-card-3d rounded-[var(--radius-md)] border border-l-4 p-3"
              style={{
                backgroundColor: "var(--color-surface-subtle)",
                borderColor: "var(--color-border)",
                borderLeftColor: "var(--color-primary)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  #{s.priorityRank} {s.teamType}
                </span>
                <Badge tone="neutral">Advisory</Badge>
              </div>
              <p className="mt-1 text-xs" style={{ color: "var(--color-text-muted)" }}>
                {s.rationale}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(Array.isArray(s.resourceItems) ? s.resourceItems : []).map((item) => (
                  <Badge key={String(item)} tone="neutral">
                    {String(item)}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
