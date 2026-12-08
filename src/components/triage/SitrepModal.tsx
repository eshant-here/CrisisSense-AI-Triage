"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, FileText, X } from "lucide-react";
import { Button } from "@/components/ui";

export interface SitrepIncidentItem {
  short_code: string;
  urgency: string;
  needs_human_verification: boolean;
  location_raw: string | null;
  location_verified: string | null;
  people_count: number | null;
  resources_needed: string[];
  reason: string;
  duplicate_count: number;
}

interface SitrepModalProps {
  open: boolean;
  incidents: SitrepIncidentItem[];
  onClose: () => void;
}

function buildSitrepText(incidents: SitrepIncidentItem[]): string {
  const now = new Date().toISOString();
  const verifiedActionable = incidents.filter(
    (i) => !i.needs_human_verification && (i.location_verified || i.location_raw)
  );
  const pendingVerification = incidents.filter(
    (i) => i.needs_human_verification || (!i.location_verified && !i.location_raw)
  );
  const totalPeople = incidents.reduce((sum, i) => sum + (i.people_count ?? 0), 0);

  const lines: string[] = [
    "============================================================",
    "CRISISSENSE SHIFT SITREP (DECISION-SUPPORT ADVISORY ONLY)",
    `Generated: ${now}`,
    "NOTICE: Prototype brief — NEVER auto-dispatched. Human confirmation required.",
    "============================================================",
    `Open Queue: ${incidents.length} | Verified Actionable: ${verifiedActionable.length} | Needs Verification: ${pendingVerification.length} | Reported People: ${totalPeople || "Unknown"}`,
    "",
    "--- [1] VERIFIED / LOCATION-GROUNDED ACTION ITEMS ---",
  ];

  if (verifiedActionable.length === 0) {
    lines.push("None currently confirmed with location evidence.");
  } else {
    for (const item of verifiedActionable) {
      const loc = item.location_verified ?? item.location_raw ?? "Unknown";
      const res = item.resources_needed.length ? item.resources_needed.join(", ") : "assessment";
      lines.push(
        `• [${item.urgency.toUpperCase()}] ${item.short_code} | Loc: ${loc} | People: ${item.people_count ?? "Unknown"} | Reports: ${item.duplicate_count} | Advisory Resources: ${res}`
      );
      lines.push(`  Reason: ${item.reason}`);
    }
  }

  lines.push("");
  lines.push("--- [2] PENDING HUMAN VERIFICATION / MISSING LOCATION (DO NOT DISPATCH YET) ---");
  if (pendingVerification.length === 0) {
    lines.push("All open incidents verified.");
  } else {
    for (const item of pendingVerification) {
      const loc = item.location_verified ?? item.location_raw ?? "UNKNOWN (NEVER GUESSED)";
      lines.push(
        `• [${item.urgency.toUpperCase()}] ${item.short_code} | Loc: ${loc} | Reason: ${item.reason}`
      );
    }
  }

  return lines.join("\n");
}

export function SitrepModal({ open, incidents, onClose }: SitrepModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const report = buildSitrepText(incidents);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sitrep-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: "rgba(11, 17, 32, 0.72)" }}
    >
      <div
        className="cs-modal-in w-full max-w-[720px] rounded-[var(--radius-lg)] border p-5 sm:p-6"
        style={{
          backgroundColor: "var(--color-surface)",
          borderColor: "var(--color-border)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5" style={{ color: "var(--color-primary)" }} aria-hidden="true" />
            <h2 id="sitrep-modal-title" className="text-lg font-semibold">
              Shift Handover SITREP (Advisory Brief)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close SITREP modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
              color: "var(--color-text)",
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mb-3 text-xs" style={{ color: "var(--color-text-muted)" }}>
          Zero-PII commander summary separating location-verified priorities from unverified holdouts.
        </p>

        <pre
          className="font-mono-code max-h-[360px] overflow-auto rounded-[var(--radius-md)] border p-3 text-xs whitespace-pre-wrap"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
            color: "var(--color-text)",
          }}
        >
          {report}
        </pre>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button variant="primary" onClick={handleCopy}>
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                Copied Brief
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy Advisory SITREP
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
