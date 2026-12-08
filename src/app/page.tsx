"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  Keyboard,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Badge, Button, Card, Toast } from "@/components/ui";
import { EditIncidentModal, EditableIncident } from "@/components/incident/EditIncidentModal";
import { SitrepModal } from "@/components/triage/SitrepModal";
import { EarlyWarningStrip, EarlyWarningZone } from "@/components/triage/EarlyWarningStrip";
import { useLocale } from "@/components/layout/LocaleProvider";
import { apiFetch } from "@/lib/csrf";

interface QueueIncident extends EditableIncident {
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

interface QueueSummary {
  critical_open: number;
  needs_verification: number;
  verified_locations: number;
  total_open: number;
}

export default function LiveQueuePage() {
  const { t } = useLocale();
  const [incidents, setIncidents] = useState<QueueIncident[]>([]);
  const [summary, setSummary] = useState<QueueSummary>({
    critical_open: 0,
    needs_verification: 0,
    verified_locations: 0,
    total_open: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [urgencyFilter, setUrgencyFilter] = useState("");
  const [reviewFilter, setReviewFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditableIncident | null>(null);
  const [sitrepOpen, setSitrepOpen] = useState(false);
  const [earlyZones, setEarlyZones] = useState<EarlyWarningZone[]>([]);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [toast, setToast] = useState<{ tone: "success" | "warning" | "error" | "info"; message: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadQueue = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (urgencyFilter) params.set("urgency", urgencyFilter);
      if (reviewFilter) params.set("needs_human_verification", reviewFilter);
      if (debouncedSearch) params.set("search", debouncedSearch);
      params.set("page_size", "50");

      const res = await apiFetch(`/api/v1/incidents?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Failed to load priority queue.");
        setLoading(false);
        return;
      }

      setIncidents(json.data ?? []);
      if (json.summary) setSummary(json.summary);

      apiFetch("/api/v1/early-warning")
        .then(async (ewRes) => {
          if (!ewRes.ok) return;
          const ewJson = await ewRes.json();
          setEarlyZones(ewJson.data?.zones ?? []);
        })
        .catch(() => {});

      setLoading(false);
    } catch {
      setError("Network error while refreshing triage queue.");
      setLoading(false);
    }
  }, [urgencyFilter, reviewFilter, debouncedSearch]);

  useEffect(() => {
    loadQueue();
    const interval = setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) {
        void loadQueue(true);
      }
    }, 10_000);
    const onVisibilityChange = () => {
      if (!document.hidden) {
        void loadQueue(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [loadQueue]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editing || sitrepOpen || incidents.length === 0) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const key = e.key.toLowerCase();
      if (key === "j") {
        e.preventDefault();
        setFocusedIndex((idx) => Math.min(incidents.length - 1, idx + 1));
      } else if (key === "k") {
        e.preventDefault();
        setFocusedIndex((idx) => Math.max(0, idx - 1));
      } else if (key === "e") {
        e.preventDefault();
        const target = incidents[focusedIndex];
        if (target) setEditing(target);
      } else if (key === "c") {
        e.preventDefault();
        const target = incidents[focusedIndex];
        if (
          target &&
          busyId !== target.id &&
          !(target.verification_status === "CONFIRMED" && !target.needs_human_verification)
        ) {
          void handleQuickAction(target, "CONFIRM");
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, sitrepOpen, incidents, focusedIndex, busyId]);

  const handleQuickAction = async (
    inc: QueueIncident,
    actionType: "CONFIRM" | "REJECT"
  ) => {
    setBusyId(inc.id);
    try {
      const res = await apiFetch(`/api/v1/incidents/${inc.id}/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action_type: actionType,
          operator_note:
            actionType === "CONFIRM"
              ? "Confirmed by control-room operator."
              : "Rejected as prank/invalid by operator.",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({
          tone: "error",
          message: json.error?.message ?? `Failed to ${actionType.toLowerCase()} incident.`,
        });
        setBusyId(null);
        return;
      }

      setToast({
        tone: actionType === "CONFIRM" ? "success" : "warning",
        message:
          actionType === "CONFIRM"
            ? `Incident ${inc.short_code} confirmed and logged.`
            : `Incident ${inc.short_code} rejected and archived.`,
      });
      setBusyId(null);
      await loadQueue(true);
    } catch {
      setToast({ tone: "error", message: "Network error during verification." });
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--color-text)" }}>
            {t.queue.title}
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>
            {t.queue.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setSitrepOpen(true)} disabled={incidents.length === 0}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            Shift SITREP
          </Button>
          <Button variant="secondary" onClick={() => loadQueue()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t.common.refresh}
          </Button>
          <Link
            href="/ingest"
            className="cs-btn-3d inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-md)] px-4 text-sm font-semibold"
            style={{
              backgroundColor: "var(--color-primary)",
              color: "#F8FAFC",
              boxShadow: "0 4px 14px -2px color-mix(in srgb, var(--color-primary) 45%, transparent)",
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.queue.ingestCta}
          </Link>
        </div>
      </section>

      {/* KPI Strip */}
      <section aria-label="Queue summary metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card accent="Critical" interactive>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
              {t.queue.criticalOpen}
            </p>
            {summary.critical_open > 0 ? (
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span
                  className="cs-beacon-ring absolute inset-0 rounded-full"
                  style={{ backgroundColor: "var(--color-error)" }}
                />
                <span
                  className="relative inline-flex h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: "var(--color-error)" }}
                />
              </span>
            ) : null}
          </div>
          <p className="mt-2 text-2xl font-bold" style={{ color: "var(--color-error)" }}>
            {summary.critical_open}
          </p>
        </Card>
        <Card accent="High" interactive>
          <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
            {t.queue.needsVerification}
          </p>
          <p className="mt-2 text-2xl font-bold" style={{ color: "var(--color-warning)" }}>
            {summary.needs_verification}
          </p>
        </Card>
        <Card accent="Low" interactive>
          <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
            {t.queue.verifiedLocations}
          </p>
          <p className="mt-2 text-2xl font-bold" style={{ color: "var(--color-success)" }}>
            {summary.verified_locations}
          </p>
        </Card>
        <Card accent="Medium" interactive>
          <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
            {t.queue.totalOpen}
          </p>
          <p className="mt-2 text-2xl font-bold" style={{ color: "var(--color-primary)" }}>
            {summary.total_open}
          </p>
        </Card>
      </section>

      {/* Early Warning & Resource Surge Strip */}
      <EarlyWarningStrip zones={earlyZones} />

      {/* Filter Toolbar */}
      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="search"
            aria-label="Search incidents"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.queue.searchPlaceholder}
            className="h-10 rounded-[var(--radius-md)] border px-3 text-sm"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
              color: "var(--color-text)",
            }}
          />

          <select
            aria-label="Filter by urgency"
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="h-10 rounded-[var(--radius-md)] border px-3 text-sm"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
              color: "var(--color-text)",
            }}
          >
            <option value="">All Urgency Tiers</option>
            <option value="Critical">Critical Only</option>
            <option value="High">High Only</option>
            <option value="Medium">Medium Only</option>
            <option value="Low">Low Only</option>
          </select>

          <select
            aria-label="Filter by verification status"
            value={reviewFilter}
            onChange={(e) => setReviewFilter(e.target.value)}
            className="h-10 rounded-[var(--radius-md)] border px-3 text-sm"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
              color: "var(--color-text)",
            }}
          >
            <option value="">All Verification States</option>
            <option value="true">Needs Human Verification</option>
            <option value="false">Verified / Clear</option>
          </select>
        </div>
      </Card>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border p-4 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-error-bg)",
            borderColor: "var(--color-error)",
            color: "var(--color-error)",
          }}
        >
          <span>{error}</span>
          <Button variant="secondary" onClick={() => loadQueue()}>
            Retry
          </Button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading queue">
          {[1, 2, 3].map((n) => (
            <Card key={n}>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="cs-shimmer h-5 w-48 rounded-[var(--radius-sm)]" />
                  <div className="cs-shimmer h-5 w-24 rounded-[var(--radius-full)]" />
                </div>
                <div className="cs-shimmer h-10 w-full rounded-[var(--radius-sm)]" />
                <div className="cs-shimmer h-4 w-3/4 rounded-[var(--radius-sm)]" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && incidents.length === 0 && (
        <Card>
          <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
            <p className="text-base font-semibold" style={{ color: "var(--color-text)" }}>
              {t.queue.emptyTitle}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setUrgencyFilter("");
                  setReviewFilter("");
                  setSearch("");
                }}
              >
                Clear Filters
              </Button>
              <Link
                href="/ingest"
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-md)] px-4 text-sm font-semibold"
                style={{ backgroundColor: "var(--color-primary)", color: "#F8FAFC" }}
              >
                {t.queue.ingestCta}
              </Link>
            </div>
          </div>
        </Card>
      )}

      {/* Live Ranked Cards */}
      {!loading && incidents.length > 0 && (
        <section aria-live="polite" aria-label="Ranked priority incidents" className="flex flex-col gap-4">
          <div className="hidden sm:flex items-center gap-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Operator Hotkeys: <span className="font-mono-code font-semibold">J / K</span> select card &bull;{" "}
              <span className="font-mono-code font-semibold">C</span> confirm &bull;{" "}
              <span className="font-mono-code font-semibold">E</span> edit
            </span>
          </div>
          {incidents.map((inc, idx) => {
            const isMutating = busyId === inc.id;
            const isAlreadyConfirmed =
              inc.verification_status === "CONFIRMED" && !inc.needs_human_verification;
            const isFocused = idx === focusedIndex;
            const displayLocation = inc.location_verified ?? inc.location_raw;

            return (
              <Card
                key={inc.id}
                accent={inc.urgency as "Critical" | "High" | "Medium" | "Low"}
                interactive
                onClick={() => setFocusedIndex(idx)}
                style={
                  isFocused
                    ? { outline: "2px solid var(--color-primary)", outlineOffset: "2px" }
                    : undefined
                }
              >
                <div className="flex flex-col gap-3">
                  {/* Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={inc.urgency.toLowerCase() as "critical" | "high" | "medium" | "low"}
                        pulse={inc.urgency === "Critical"}
                      >
                        {inc.urgency.toUpperCase()}
                      </Badge>
                      <span className="font-mono-code text-sm font-semibold" style={{ color: "var(--color-text)" }}>
                        {inc.short_code}
                      </span>
                      <Badge tone="neutral">{inc.detected_language}</Badge>
                      <span className="inline-flex items-center gap-2 font-mono-code text-xs" style={{ color: "var(--color-text-muted)" }}>
                        <span>
                          Severity: {inc.severity_score}/100 &bull; Confidence: {Math.round(inc.confidence * 100)}%
                        </span>
                        <span
                          aria-hidden="true"
                          className="hidden sm:inline-block h-1.5 w-16 overflow-hidden rounded-[var(--radius-full)]"
                          style={{ backgroundColor: "var(--color-surface-subtle)" }}
                        >
                          <span
                            className="block h-full rounded-[var(--radius-full)]"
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
                        </span>
                      </span>
                      {inc.duplicate_count > 1 && (
                        <Badge tone="medium">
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

                  {/* Mandatory Reason */}
                  <div
                    className="rounded-[var(--radius-md)] border border-l-4 px-3 py-2 text-sm"
                    style={{
                      background:
                        "linear-gradient(90deg, color-mix(in srgb, var(--color-primary) 10%, var(--color-surface-subtle)), var(--color-surface-subtle))",
                      borderColor: "var(--color-border)",
                      borderLeftColor: "var(--color-primary)",
                      color: "var(--color-text)",
                    }}
                  >
                    <span className="font-semibold">Reason: </span>
                    {inc.reason}
                  </div>

                  {/* Masked Citizen Text */}
                  <p className="text-base" style={{ color: "var(--color-text)" }}>
                    &ldquo;{inc.latest_masked_text}&rdquo;
                  </p>

                  {/* Entities Row */}
                  <div className="flex flex-wrap items-center gap-4 text-sm" style={{ color: "var(--color-text-muted)" }}>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      {displayLocation ? (
                        <span>
                          {displayLocation}{" "}
                          {inc.is_location_verified && (
                            <span className="font-semibold" style={{ color: "var(--color-success)" }}>
                              (Verified)
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="font-semibold" style={{ color: "var(--color-warning)" }}>
                          Location: Unknown (Needs Verification)
                        </span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-4 w-4" aria-hidden="true" />
                      People: {inc.people_count ?? "Unknown"}
                    </span>
                    {inc.injuries_summary && (
                      <span style={{ color: "var(--color-error)" }}>
                        Injuries: {inc.injuries_summary}
                      </span>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {inc.resources_needed.map((res) => (
                        <Badge key={res} tone="neutral">
                          {res}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                    style={{ borderColor: "var(--color-border)" }}
                  >
                    <Link
                      href={`/incidents/${inc.id}`}
                      className="cs-btn-3d inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-sm font-medium"
                      style={{
                        backgroundColor: "var(--color-surface-subtle)",
                        borderColor: "var(--color-border)",
                        color: "var(--color-text)",
                      }}
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      {t.queue.inspectTrace}
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isAlreadyConfirmed && (
                        <Button
                          variant="secondary"
                          disabled={isMutating}
                          isLoading={isMutating}
                          onClick={() => handleQuickAction(inc, "CONFIRM")}
                        >
                          {t.queue.confirm}
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        disabled={isMutating}
                        onClick={() => setEditing(inc)}
                      >
                        {t.queue.edit}
                      </Button>
                      <Button
                        variant="danger"
                        disabled={isMutating}
                        onClick={() => handleQuickAction(inc, "REJECT")}
                      >
                        {t.queue.reject}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>
      )}

      <SitrepModal
        open={sitrepOpen}
        incidents={incidents}
        onClose={() => setSitrepOpen(false)}
      />

      <EditIncidentModal
        incident={editing}
        onClose={() => setEditing(null)}
        onSaved={(msg) => {
          setEditing(null);
          setToast({ tone: "success", message: msg });
          loadQueue(true);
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
