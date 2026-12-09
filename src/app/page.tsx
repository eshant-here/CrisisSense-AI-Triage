"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  Flame,
  Keyboard,
  Layers,
  MapPin,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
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

function TelemetryRing({
  value,
  max,
  color,
  size = 52,
}: {
  value: number;
  max: number;
  color: string;
  size?: number;
}) {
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

  const focusedIncident = incidents[focusedIndex] ?? incidents[0] ?? null;

  const urgencyCounts = incidents.reduce(
    (acc, inc) => {
      if (inc.urgency === "Critical") acc.critical += 1;
      else if (inc.urgency === "High") acc.high += 1;
      else if (inc.urgency === "Medium") acc.medium += 1;
      else acc.low += 1;
      return acc;
    },
    { critical: 0, high: 0, medium: 0, low: 0 }
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Command Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-full)] border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider"
              style={{
                backgroundColor: "color-mix(in srgb, var(--color-primary) 10%, var(--color-surface))",
                borderColor: "color-mix(in srgb, var(--color-primary) 30%, var(--color-border))",
                color: "var(--color-primary)",
              }}
            >
              <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                <span
                  className="cs-beacon-ring absolute inset-0 rounded-full"
                  style={{ backgroundColor: "var(--color-primary)" }}
                />
                <span
                  className="relative inline-flex h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: "var(--color-primary)" }}
                />
              </span>
              Control Room Telemetry
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl" style={{ color: "var(--color-text)" }}>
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
              boxShadow: "0 6px 16px -4px color-mix(in srgb, var(--color-primary) 55%, transparent)",
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.queue.ingestCta}
          </Link>
        </div>
      </section>

      {/* KPI Telemetry Strip */}
      <section aria-label="Queue summary metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card accent="Critical" interactive>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5" style={{ color: "var(--color-error)" }} aria-hidden="true" />
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
                  {t.queue.criticalOpen}
                </p>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <p className="text-3xl font-bold tracking-tight" style={{ color: "var(--color-error)" }}>
                  {summary.critical_open}
                </p>
                {summary.critical_open > 0 && (
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span
                      className="cs-beacon-ring absolute inset-0 rounded-full"
                      style={{ backgroundColor: "var(--color-error)" }}
                    />
                    <span
                      className="relative inline-flex h-2 w-2 rounded-full"
                      style={{ backgroundColor: "var(--color-error)" }}
                    />
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                Immediate life-safety tier
              </p>
            </div>
            <TelemetryRing
              value={summary.critical_open}
              max={Math.max(1, summary.total_open)}
              color="var(--color-error)"
            />
          </div>
        </Card>

        <Card accent="High" interactive>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" style={{ color: "var(--color-warning)" }} aria-hidden="true" />
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
                  {t.queue.needsVerification}
                </p>
              </div>
              <p className="mt-1.5 text-3xl font-bold tracking-tight" style={{ color: "var(--color-warning)" }}>
                {summary.needs_verification}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                Awaiting human sign-off
              </p>
            </div>
            <TelemetryRing
              value={summary.needs_verification}
              max={Math.max(1, summary.total_open)}
              color="var(--color-warning)"
            />
          </div>
        </Card>

        <Card accent="Low" interactive>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--color-success)" }} aria-hidden="true" />
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
                  {t.queue.verifiedLocations}
                </p>
              </div>
              <p className="mt-1.5 text-3xl font-bold tracking-tight" style={{ color: "var(--color-success)" }}>
                {summary.verified_locations}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                Geocoded &amp; plotted on map
              </p>
            </div>
            <TelemetryRing
              value={summary.verified_locations}
              max={Math.max(1, summary.total_open)}
              color="var(--color-success)"
            />
          </div>
        </Card>

        <Card accent="Medium" interactive>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" style={{ color: "var(--color-primary)" }} aria-hidden="true" />
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
                  {t.queue.totalOpen}
                </p>
              </div>
              <p className="mt-1.5 text-3xl font-bold tracking-tight" style={{ color: "var(--color-primary)" }}>
                {summary.total_open}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                Active control-room stream
              </p>
            </div>
            <div
              className="flex h-12 w-12 items-center justify-center rounded-[var(--radius-lg)] border"
              style={{
                backgroundColor: "color-mix(in srgb, var(--color-primary) 12%, var(--color-surface-subtle))",
                borderColor: "color-mix(in srgb, var(--color-primary) 30%, var(--color-border))",
                color: "var(--color-primary)",
              }}
              aria-hidden="true"
            >
              <Activity className="h-6 w-6" />
            </div>
          </div>
        </Card>
      </section>

      {/* Segmented Filter Command Bar */}
      <div
        className="cs-glass-panel flex flex-col gap-3 rounded-[var(--radius-lg)] border p-2.5 lg:flex-row lg:items-center lg:justify-between"
        style={{
          borderColor: "var(--color-border)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--color-text-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search incidents"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.queue.searchPlaceholder}
            className="h-10 w-full rounded-[var(--radius-md)] border pl-9 pr-3 text-sm"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
              color: "var(--color-text)",
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter by urgency"
            className="flex flex-wrap items-center gap-1 rounded-[var(--radius-md)] border p-1"
            style={{
              backgroundColor: "var(--color-surface-subtle)",
              borderColor: "var(--color-border)",
            }}
          >
            {(
              [
                { value: "", label: "All", dot: "var(--color-text-muted)" },
                { value: "Critical", label: "Critical", dot: "var(--color-error)" },
                { value: "High", label: "High", dot: "var(--color-warning)" },
                { value: "Medium", label: "Medium", dot: "var(--color-primary)" },
                { value: "Low", label: "Low", dot: "var(--color-success)" },
              ] as const
            ).map((opt) => {
              const active = urgencyFilter === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setUrgencyFilter(opt.value)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-semibold transition-all"
                  style={{
                    backgroundColor: active ? "var(--color-surface)" : "transparent",
                    color: active ? "var(--color-text)" : "var(--color-text-muted)",
                    boxShadow: active ? "var(--shadow-sm)" : "none",
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: opt.dot }}
                    aria-hidden="true"
                  />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filter by verification status"
            value={reviewFilter}
            onChange={(e) => setReviewFilter(e.target.value)}
            className="h-10 rounded-[var(--radius-md)] border px-3 text-xs font-semibold"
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
      </div>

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

      {/* 2-Column Command Workspace: Ranked Queue + Right Telemetry Inspector */}
      {!loading && incidents.length > 0 && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section
            aria-live="polite"
            aria-label="Ranked priority incidents"
            className="flex flex-col gap-4 lg:col-span-8"
          >
            <div className="hidden sm:flex items-center justify-between gap-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
              <span className="inline-flex items-center gap-2">
                <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Operator Hotkeys: <span className="font-mono-code font-semibold">J / K</span> select card &bull;{" "}
                  <span className="font-mono-code font-semibold">C</span> confirm &bull;{" "}
                  <span className="font-mono-code font-semibold">E</span> edit
                </span>
              </span>
              <span className="font-mono-code">Showing {incidents.length} ranked incident(s)</span>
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
                  <div className="flex flex-col gap-3.5">
                    {/* Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="font-mono-code rounded-[var(--radius-sm)] px-1.5 py-0.5 text-[11px] font-bold"
                          style={{
                            backgroundColor: "var(--color-surface-subtle)",
                            color: "var(--color-text-muted)",
                          }}
                        >
                          #{idx + 1}
                        </span>
                        <Badge
                          tone={inc.urgency.toLowerCase() as "critical" | "high" | "medium" | "low"}
                          pulse={inc.urgency === "Critical"}
                        >
                          {inc.urgency.toUpperCase()}
                        </Badge>
                        <span className="font-mono-code text-sm font-bold" style={{ color: "var(--color-text)" }}>
                          {inc.short_code}
                        </span>
                        <Badge tone="neutral">{inc.detected_language}</Badge>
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

                    {/* Citizen Quote */}
                    <p
                      className="border-l-2 pl-3 text-base font-medium leading-relaxed"
                      style={{
                        borderColor: "var(--color-border)",
                        color: "var(--color-text)",
                      }}
                    >
                      &ldquo;{inc.latest_masked_text}&rdquo;
                    </p>

                    {/* Mandatory Reason */}
                    <div
                      className="rounded-[var(--radius-md)] border border-l-4 px-3 py-2 text-sm"
                      style={{
                        background:
                          "linear-gradient(90deg, color-mix(in srgb, var(--color-primary) 9%, var(--color-surface-subtle)), var(--color-surface-subtle))",
                        borderColor: "var(--color-border)",
                        borderLeftColor: "var(--color-primary)",
                        color: "var(--color-text)",
                      }}
                    >
                      <span className="font-semibold" style={{ color: "var(--color-primary)" }}>
                        AI Rationale:{" "}
                      </span>
                      {inc.reason}
                    </div>

                    {/* Structured Fact Tiles */}
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      <div
                        className="rounded-[var(--radius-md)] border px-2.5 py-2"
                        style={{
                          backgroundColor: "var(--color-surface-subtle)",
                          borderColor: "var(--color-border)",
                        }}
                      >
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

                      <div
                        className="rounded-[var(--radius-md)] border px-2.5 py-2"
                        style={{
                          backgroundColor: "var(--color-surface-subtle)",
                          borderColor: "var(--color-border)",
                        }}
                      >
                        <span className="block text-[10px] font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
                          People / Confidence
                        </span>
                        <span className="font-mono-code mt-0.5 inline-flex items-center gap-1 font-semibold" style={{ color: "var(--color-text)" }}>
                          <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {inc.people_count ?? "?"} &bull; {Math.round(inc.confidence * 100)}%
                        </span>
                      </div>

                      <div
                        className="rounded-[var(--radius-md)] border px-2.5 py-2"
                        style={{
                          backgroundColor: "var(--color-surface-subtle)",
                          borderColor: "var(--color-border)",
                        }}
                      >
                        <span className="block text-[10px] font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
                          Severity Gauge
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
                          <span className="font-mono-code font-bold" style={{ color: "var(--color-text)" }}>
                            {inc.severity_score}
                          </span>
                        </div>
                      </div>

                      <div
                        className="rounded-[var(--radius-md)] border px-2.5 py-2"
                        style={{
                          backgroundColor: inc.injuries_summary ? "var(--color-error-bg)" : "var(--color-surface-subtle)",
                          borderColor: inc.injuries_summary
                            ? "color-mix(in srgb, var(--color-error) 35%, var(--color-border))"
                            : "var(--color-border)",
                        }}
                      >
                        <span className="block text-[10px] font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
                          Medical / Injuries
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
                          Suggested Resources:
                        </span>
                        {inc.resources_needed.map((res) => (
                          <Badge key={res} tone="medium">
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

          {/* Right Tactical Inspector & Surge Sidebar */}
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
                      className="cs-btn-3d inline-flex h-10 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-xs font-semibold"
                      style={{
                        backgroundColor: "var(--color-primary)",
                        borderColor: "transparent",
                        color: "#F8FAFC",
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      5-Agent Trace
                    </Link>
                    <Button variant="secondary" onClick={() => setEditing(focusedIncident)}>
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
                  <span className="font-mono-code text-xs font-semibold" style={{ color: "var(--color-text)" }}>
                    {incidents.length} shown
                  </span>
                </div>
                <div
                  className="flex h-2.5 w-full overflow-hidden rounded-[var(--radius-full)]"
                  style={{ backgroundColor: "var(--color-surface-subtle)" }}
                >
                  {urgencyCounts.critical > 0 && (
                    <div
                      style={{
                        width: `${(urgencyCounts.critical / incidents.length) * 100}%`,
                        backgroundColor: "var(--color-error)",
                      }}
                    />
                  )}
                  {urgencyCounts.high > 0 && (
                    <div
                      style={{
                        width: `${(urgencyCounts.high / incidents.length) * 100}%`,
                        backgroundColor: "var(--color-warning)",
                      }}
                    />
                  )}
                  {urgencyCounts.medium > 0 && (
                    <div
                      style={{
                        width: `${(urgencyCounts.medium / incidents.length) * 100}%`,
                        backgroundColor: "var(--color-primary)",
                      }}
                    />
                  )}
                  {urgencyCounts.low > 0 && (
                    <div
                      style={{
                        width: `${(urgencyCounts.low / incidents.length) * 100}%`,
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
        </div>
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
