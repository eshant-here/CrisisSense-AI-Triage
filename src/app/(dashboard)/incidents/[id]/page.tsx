"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, AlertTriangle, CheckCircle2, MapPin, ShieldAlert } from "lucide-react";
import { Badge, Button, Card, Toast } from "@/components/ui";
import { EditIncidentModal } from "@/components/incident/EditIncidentModal";
import { apiFetch } from "@/lib/csrf";

interface IncidentDetailData {
  id: string;
  shortCode: string;
  urgency: string;
  status: string;
  verificationStatus: string;
  needsHumanVerification: boolean;
  detectedLanguage: string;
  locationRaw: string | null;
  locationVerified: string | null;
  isLocationVerified: boolean;
  peopleCount: number | null;
  injuriesSummary: string | null;
  resourcesNeeded: string[];
  confidence: number;
  reason: string;
  duplicateCount: number;
  isFallbackGenerated: boolean;
  rawMessages: Array<{
    id: string;
    sourceChannel: string;
    maskedText: string;
    piiDetected: boolean;
    injectionFlagged: boolean;
    createdAt: string;
  }>;
  resourceSuggestions: Array<{
    id: string;
    priorityRank: number;
    teamType: string;
    resourceItems: string[];
    rationale: string;
    advisoryOnly: boolean;
  }>;
  verificationActions: Array<{
    id: string;
    actionType: string;
    operatorNote: string | null;
    createdAt: string;
    actor: { fullName: string; role: string };
  }>;
  extractions: Array<{
    id: string;
    modelUsed: string;
    isFallback: boolean;
    pipelineVersion: string;
    agentTraces: Array<{
      id: string;
      agentName: string;
      stageOrder: number;
      promptVersion: string;
      status: string;
      latencyMs: number;
      outputPayload: Record<string, unknown>;
    }>;
  }>;
}

export default function IncidentDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [detail, setDetail] = useState<IncidentDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [toast, setToast] = useState<{ tone: "success" | "warning" | "error"; message: string } | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/v1/incidents/${id}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Failed to load incident.");
        setLoading(false);
        return;
      }
      setDetail(json.data);
      setLoading(false);
    } catch {
      setError("Network error loading incident detail.");
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleAction = async (actionType: "CONFIRM" | "REJECT") => {
    if (!detail) return;
    setMutating(true);
    try {
      const res = await apiFetch(`/api/v1/incidents/${detail.id}/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action_type: actionType,
          operator_note:
            actionType === "CONFIRM"
              ? "Confirmed from incident detail inspector."
              : "Rejected from incident detail inspector.",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({ tone: "error", message: json.error?.message ?? "Action failed." });
        setMutating(false);
        return;
      }
      setToast({
        tone: actionType === "CONFIRM" ? "success" : "warning",
        message: `Incident ${detail.shortCode} ${actionType === "CONFIRM" ? "confirmed" : "rejected"}.`,
      });
      setMutating(false);
      await loadDetail();
    } catch {
      setToast({ tone: "error", message: "Network error performing verification." });
      setMutating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading incident trace">
        <Card>
          <div className="flex flex-col gap-3">
            <div className="cs-shimmer h-6 w-56 rounded-[var(--radius-sm)]" />
            <div className="cs-shimmer h-4 w-80 rounded-[var(--radius-sm)]" />
            <div className="cs-shimmer h-12 w-full rounded-[var(--radius-sm)]" />
          </div>
        </Card>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <div className="flex flex-col gap-3">
              <div className="cs-shimmer h-5 w-40 rounded-[var(--radius-sm)]" />
              <div className="cs-shimmer h-20 w-full rounded-[var(--radius-sm)]" />
            </div>
          </Card>
          <Card>
            <div className="flex flex-col gap-3">
              <div className="cs-shimmer h-5 w-44 rounded-[var(--radius-sm)]" />
              <div className="cs-shimmer h-20 w-full rounded-[var(--radius-sm)]" />
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <Card>
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium" style={{ color: "var(--color-error)" }}>
            {error ?? "Incident not found."}
          </p>
          <Link href="/" className="text-sm font-semibold" style={{ color: "var(--color-primary)" }}>
            &larr; Back to Queue
          </Link>
        </div>
      </Card>
    );
  }

  const latestExtraction = detail.extractions[0];
  const traces = latestExtraction?.agentTraces ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold"
          style={{ color: "var(--color-primary)" }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Queue
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {!(detail.verificationStatus === "CONFIRMED" && !detail.needsHumanVerification) && (
            <Button
              variant="primary"
              disabled={mutating || detail.status === "REJECTED"}
              isLoading={mutating}
              onClick={() => handleAction("CONFIRM")}
            >
              Confirm
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={mutating || detail.status === "REJECTED"}
            onClick={() => setEditOpen(true)}
          >
            Edit Fields
          </Button>
          <Button
            variant="danger"
            disabled={mutating || detail.status === "REJECTED"}
            onClick={() => handleAction("REJECT")}
          >
            Reject
          </Button>
        </div>
      </div>

      {/* Header Summary */}
      <Card accent={detail.urgency as "Critical" | "High" | "Medium" | "Low"}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={detail.urgency.toLowerCase() as "critical" | "high" | "medium" | "low"}
              pulse={detail.urgency === "Critical"}
            >
              {detail.urgency.toUpperCase()}
            </Badge>
            <h1 className="font-mono-code text-xl font-bold">{detail.shortCode}</h1>
            <Badge tone={detail.needsHumanVerification ? "warning" : "success"}>
              {detail.needsHumanVerification ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Needs human verification
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {detail.verificationStatus}
                </>
              )}
            </Badge>
            <Badge tone="neutral">Confidence: {Math.round(detail.confidence * 100)}%</Badge>
          </div>

          <p className="text-base font-medium">{detail.reason}</p>

          <div className="flex flex-wrap gap-4 text-sm" style={{ color: "var(--color-text-muted)" }}>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {detail.locationVerified ?? detail.locationRaw ?? "Unknown (Never Guessed)"}
            </span>
            <span>People: {detail.peopleCount ?? "Unknown"}</span>
            <span>Injuries: {detail.injuriesSummary ?? "None reported"}</span>
            <span>Reports Merged: {detail.duplicateCount}</span>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Messages + Advisory Suggestions */}
        <div className="flex flex-col gap-6 lg:col-span-6">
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
              Advisory Only — Never Auto-Dispatched. Operator confirmation required.
            </div>

            {detail.resourceSuggestions.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
                No team suggestions generated for this incident.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {detail.resourceSuggestions.map((s) => (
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

          <Card>
            <h2 className="mb-3 text-lg font-semibold">
              Linked Citizen Messages ({detail.rawMessages.length})
            </h2>
            <div className="flex flex-col gap-3">
              {detail.rawMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-[var(--radius-md)] border p-3 text-sm"
                  style={{
                    backgroundColor: "var(--color-surface-subtle)",
                    borderColor: "var(--color-border)",
                  }}
                >
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                    <Badge tone="neutral">{msg.sourceChannel}</Badge>
                    {msg.piiDetected && <Badge tone="success">PII Masked</Badge>}
                    {msg.injectionFlagged && <Badge tone="error">Injection Flagged</Badge>}
                  </div>
                  <p>{msg.maskedText}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right: 5-Agent Trace + Verification History */}
        <div className="flex flex-col gap-6 lg:col-span-6">
          <Card>
            <h2 className="mb-3 text-lg font-semibold">
              5-Agent Pipeline Trace ({latestExtraction?.modelUsed ?? "Seeded"})
            </h2>
            {traces.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
                No pipeline traces recorded (seeded sample incident).
              </p>
            ) : (
              <div
                className="relative flex flex-col gap-3 border-l-2 pl-5"
                style={{ borderColor: "color-mix(in srgb, var(--color-primary) 40%, var(--color-border))" }}
              >
                {traces.map((tr) => (
                  <div
                    key={tr.id}
                    className="cs-card-3d relative rounded-[var(--radius-md)] border p-3 text-xs"
                    style={{
                      backgroundColor: "var(--color-surface-subtle)",
                      borderColor: "var(--color-border)",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="font-mono-code absolute -left-[31px] top-3 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold"
                      style={{
                        backgroundColor: "var(--color-surface)",
                        borderColor: tr.status === "SUCCESS" ? "var(--color-primary)" : "var(--color-warning)",
                        color: tr.status === "SUCCESS" ? "var(--color-primary)" : "var(--color-warning)",
                        boxShadow: "0 0 10px color-mix(in srgb, var(--color-primary) 35%, transparent)",
                      }}
                    >
                      {tr.stageOrder}
                    </span>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-code font-semibold">
                        {tr.stageOrder}. {tr.agentName} ({tr.promptVersion})
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code" style={{ color: "var(--color-text-muted)" }}>
                          {tr.latencyMs}ms
                        </span>
                        <Badge tone={tr.status === "SUCCESS" ? "success" : "warning"}>
                          {tr.status}
                        </Badge>
                      </div>
                    </div>
                    <pre className="font-mono-code mt-2 overflow-x-auto text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                      {JSON.stringify(tr.outputPayload, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-lg font-semibold">Verification Audit History</h2>
            {detail.verificationActions.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
                No human verification actions recorded yet.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {detail.verificationActions.map((act) => (
                  <div
                    key={act.id}
                    className="rounded-[var(--radius-md)] border p-3 text-xs"
                    style={{
                      backgroundColor: "var(--color-surface-subtle)",
                      borderColor: "var(--color-border)",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        {act.actionType} by {act.actor.fullName} ({act.actor.role})
                      </span>
                      <span className="font-mono-code" style={{ color: "var(--color-text-muted)" }}>
                        {new Date(act.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {act.operatorNote && <p className="mt-1">{act.operatorNote}</p>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <EditIncidentModal
        incident={
          editOpen
            ? {
                id: detail.id,
                short_code: detail.shortCode,
                urgency: detail.urgency,
                location_raw: detail.locationRaw,
                location_verified: detail.locationVerified,
                people_count: detail.peopleCount,
                injuries_summary: detail.injuriesSummary,
                resources_needed: Array.isArray(detail.resourcesNeeded)
                  ? detail.resourcesNeeded
                  : [],
                reason: detail.reason,
              }
            : null
        }
        onClose={() => setEditOpen(false)}
        onSaved={(msg) => {
          setEditOpen(false);
          setToast({ tone: "success", message: msg });
          loadDetail();
        }}
      />

      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast tone={toast.tone} message={toast.message} onDismiss={() => setToast(null)} />
        </div>
      )}
    </div>
  );
}
