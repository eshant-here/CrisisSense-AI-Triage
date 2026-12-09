"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  FileText,
  Flame,
  Keyboard,
  Layers,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Button, Card, Toast } from "@/components/ui";
import { EditIncidentModal, EditableIncident } from "@/components/incident/EditIncidentModal";
import { SitrepModal } from "@/components/triage/SitrepModal";
import { EarlyWarningZone } from "@/components/triage/EarlyWarningStrip";
import { QueueIncident, QueueIncidentCard } from "@/components/triage/QueueIncidentCard";
import { FocusedInspectorPanel } from "@/components/triage/FocusedInspectorPanel";
import { useLocale } from "@/components/layout/LocaleProvider";
import { apiFetch } from "@/lib/csrf";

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

  const handleQuickAction = useCallback(
    async (inc: QueueIncident, actionType: "CONFIRM" | "REJECT") => {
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
    },
    [loadQueue]
  );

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
  }, [editing, sitrepOpen, incidents, focusedIndex, busyId, handleQuickAction]);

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
              boxShadow: "var(--shadow-sm)",
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.queue.ingestCta}
          </Link>
        </div>
      </section>

      {/* KPI Summary Strip */}
      <section aria-label="Queue summary metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card accent="Critical" interactive>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
                {t.queue.criticalOpen}
              </p>
              <p className="mt-1.5 font-mono-code text-2xl font-bold tabular-nums" style={{ color: "var(--color-error)" }}>
                {summary.critical_open}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                Immediate priority
              </p>
            </div>
            <Flame className="h-4 w-4 shrink-0" style={{ color: "var(--color-error)" }} aria-hidden="true" />
          </div>
        </Card>

        <Card accent="High" interactive>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
                {t.queue.needsVerification}
              </p>
              <p className="mt-1.5 font-mono-code text-2xl font-bold tabular-nums" style={{ color: "var(--color-warning)" }}>
                {summary.needs_verification}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                Awaiting sign-off
              </p>
            </div>
            <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: "var(--color-warning)" }} aria-hidden="true" />
          </div>
        </Card>

        <Card interactive>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
                {t.queue.verifiedLocations}
              </p>
              <p className="mt-1.5 font-mono-code text-2xl font-bold tabular-nums" style={{ color: "var(--color-success)" }}>
                {summary.verified_locations}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                Geocoded &amp; mappable
              </p>
            </div>
            <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: "var(--color-success)" }} aria-hidden="true" />
          </div>
        </Card>

        <Card interactive>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}>
                {t.queue.totalOpen}
              </p>
              <p className="mt-1.5 font-mono-code text-2xl font-bold tabular-nums" style={{ color: "var(--color-text)" }}>
                {summary.total_open}
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                Active queue stream
              </p>
            </div>
            <Layers className="h-4 w-4 shrink-0" style={{ color: "var(--color-primary)" }} aria-hidden="true" />
          </div>
        </Card>
      </section>

      {/* Segmented Filter Command Bar */}
      <div
        className="flex flex-col gap-2.5 rounded-[var(--radius-lg)] border p-2.5 lg:flex-row lg:items-center lg:justify-between"
        style={{
          backgroundColor: "var(--color-surface)",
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
                  aria-pressed={active}
                  onClick={() => setUrgencyFilter(opt.value)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-sm)] px-3 text-xs font-semibold transition-all"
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
            {incidents.map((inc, idx) => (
              <QueueIncidentCard
                key={inc.id}
                incident={inc}
                rank={idx + 1}
                isFocused={idx === focusedIndex}
                isMutating={busyId === inc.id}
                labels={{
                  inspectTrace: t.queue.inspectTrace,
                  confirm: t.queue.confirm,
                  edit: t.queue.edit,
                  reject: t.queue.reject,
                }}
                onSelect={() => setFocusedIndex(idx)}
                onQuickAction={handleQuickAction}
                onEdit={setEditing}
              />
            ))}
          </section>

          <FocusedInspectorPanel
            focusedIncident={focusedIncident}
            totalDisplayed={incidents.length}
            urgencyCounts={urgencyCounts}
            earlyZones={earlyZones}
            onEdit={setEditing}
          />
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
