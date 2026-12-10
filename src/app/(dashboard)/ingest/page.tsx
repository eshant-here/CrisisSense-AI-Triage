"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Card, Toast } from "@/components/ui";
import { ExtractionPreview, ExtractionPreviewPanel } from "@/components/ingest/ExtractionPreviewPanel";
import { SingleIntakeForm } from "@/components/ingest/SingleIntakeForm";
import { BulkUploadForm } from "@/components/ingest/BulkUploadForm";
import { ReplayControls, ReplaySessionState } from "@/components/ingest/ReplayControls";
import { useLocale } from "@/components/layout/LocaleProvider";
import { apiFetch } from "@/lib/csrf";

type IntakeTab = "single" | "bulk" | "voice" | "replay";

export default function IngestPage() {
  const { t } = useLocale();
  const [tab, setTab] = useState<IntakeTab>("single");
  const [singleText, setSingleText] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ExtractionPreview | null>(null);
  const [bulkSummary, setBulkSummary] = useState<{ total: number; succeeded: number; failed: number } | null>(null);
  const [toast, setToast] = useState<{ tone: "success" | "warning" | "error" | "info"; message: string } | null>(null);

  const [replaySession, setReplaySession] = useState<ReplaySessionState | null>(null);
  const [replaySpeed, setReplaySpeed] = useState<1 | 2 | 5>(2);
  const [autoRunning, setAutoRunning] = useState(false);

  const handleStepReplay = useCallback(async (sessionId: string, count = 1) => {
    try {
      const res = await apiFetch(`/api/v1/replay/sessions/${sessionId}/step`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ count }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAutoRunning(false);
        return;
      }
      setReplaySession(json.data.session);
      const last = json.data.ingested?.[json.data.ingested.length - 1];
      if (last) setPreview(last);
      if (json.data.session.status === "COMPLETED") {
        setAutoRunning(false);
        setToast({ tone: "success", message: "Simulate Night replay completed." });
      }
    } catch {
      setAutoRunning(false);
    }
  }, []);

  useEffect(() => {
    if (!autoRunning || !replaySession || replaySession.status === "COMPLETED") {
      return;
    }
    const intervalMs = Math.max(600, Math.round(3000 / replaySpeed));
    const timer = setTimeout(() => {
      void handleStepReplay(replaySession.id, 1);
    }, intervalMs);
    return () => clearTimeout(timer);
  }, [autoRunning, replaySession, replaySpeed, handleStepReplay]);

  const handleSingleSubmit = async (e: React.FormEvent, channel: "MANUAL" | "VOICE" = "MANUAL") => {
    e.preventDefault();
    setError(null);
    setBulkSummary(null);
    setIsSubmitting(true);

    try {
      const res = await apiFetch("/api/v1/messages/triage", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: singleText, source_channel: channel }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Failed to analyze message.");
        setIsSubmitting(false);
        return;
      }
      setPreview(json.data);
      setToast({
        tone: json.data.is_fallback ? "warning" : "success",
        message: `Queued ${json.data.short_code}${json.data.merged_into_existing ? " (merged duplicate)" : ""}.`,
      });
      setIsSubmitting(false);
    } catch {
      setError("Network error submitting message.");
      setIsSubmitting(false);
    }
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPreview(null);

    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 3);

    if (lines.length === 0) {
      setError("Paste at least one line (minimum 3 characters per message).");
      return;
    }
    if (lines.length > 50) {
      setError("Bulk batches are capped at 50 messages per submission.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiFetch("/api/v1/messages/bulk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: lines.map((text) => ({ text })),
          source_channel: "BULK",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Bulk ingestion failed.");
        setIsSubmitting(false);
        return;
      }

      setBulkSummary({
        total: json.data.total,
        succeeded: json.data.succeeded,
        failed: json.data.failed,
      });
      const firstSuccess = json.data.results?.find((r: { ok: boolean }) => r.ok)?.data;
      if (firstSuccess) setPreview(firstSuccess);
      setToast({
        tone: "success",
        message: `Processed ${json.data.succeeded}/${json.data.total} messages into priority queue.`,
      });
      setIsSubmitting(false);
    } catch {
      setError("Network error submitting bulk batch.");
      setIsSubmitting(false);
    }
  };

  const handleStartReplay = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await apiFetch("/api/v1/replay/sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ speed_multiplier: replaySpeed }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not start replay session.");
        setIsSubmitting(false);
        return;
      }
      setReplaySession(json.data);
      setAutoRunning(true);
      setIsSubmitting(false);
    } catch {
      setError("Network error starting Simulate Night replay.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--color-text)" }}>
            {t.ingest.title}
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>
            {t.ingest.subtitle}
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex h-10 items-center justify-center rounded-[var(--radius-md)] border px-4 text-sm font-semibold"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
            color: "var(--color-text)",
          }}
        >
          View Priority Queue &rarr;
        </Link>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Intake Controls */}
        <div className="lg:col-span-7">
          <Card>
            <div className="flex flex-col gap-4">
              <div
                role="tablist"
                aria-label="Intake mode"
                className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] p-1 sm:grid-cols-4"
                style={{ backgroundColor: "var(--color-surface-subtle)" }}
              >
                {(
                  [
                    { id: "single", label: t.ingest.tabSingle },
                    { id: "bulk", label: t.ingest.tabBulk },
                    { id: "voice", label: t.ingest.tabVoice },
                    { id: "replay", label: t.ingest.tabReplay },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    onClick={() => {
                      setTab(item.id);
                      setError(null);
                    }}
                    className="min-h-[40px] rounded-[var(--radius-sm)] px-3 py-2 text-xs font-semibold sm:text-sm"
                    style={{
                      backgroundColor: tab === item.id ? "var(--color-surface)" : "transparent",
                      color: tab === item.id ? "var(--color-primary)" : "var(--color-text-muted)",
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-[var(--radius-md)] border px-3 py-2 text-sm font-medium"
                  style={{
                    backgroundColor: "var(--color-error-bg)",
                    borderColor: "var(--color-error)",
                    color: "var(--color-error)",
                  }}
                >
                  {error}
                </div>
              )}

              {(tab === "single" || tab === "voice") && (
                <SingleIntakeForm
                  mode={tab}
                  singleText={singleText}
                  isSubmitting={isSubmitting}
                  analyzeLabel={t.ingest.analyzeBtn}
                  onTextChange={setSingleText}
                  onError={setError}
                  onSubmit={handleSingleSubmit}
                />
              )}

              {tab === "bulk" && (
                <BulkUploadForm
                  bulkText={bulkText}
                  isSubmitting={isSubmitting}
                  bulkSummary={bulkSummary}
                  submitLabel={t.ingest.bulkBtn}
                  onTextChange={setBulkText}
                  onFileError={setError}
                  onSubmit={handleBulkSubmit}
                />
              )}

              {tab === "replay" && (
                <ReplayControls
                  replaySpeed={replaySpeed}
                  replaySession={replaySession}
                  isSubmitting={isSubmitting}
                  autoRunning={autoRunning}
                  onSpeedChange={setReplaySpeed}
                  onStartReplay={handleStartReplay}
                  onToggleAutoRun={() => setAutoRunning((v) => !v)}
                />
              )}
            </div>
          </Card>
        </div>

        {/* Right: Live Extraction Preview */}
        <div className="lg:col-span-5">
          <ExtractionPreviewPanel
            title={t.ingest.previewTitle}
            isSubmitting={isSubmitting}
            preview={preview}
          />
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast tone={toast.tone} message={toast.message} onDismiss={() => setToast(null)} />
        </div>
      )}
    </div>
  );
}
