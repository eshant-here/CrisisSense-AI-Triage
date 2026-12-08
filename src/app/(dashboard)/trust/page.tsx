"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Play, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, Toast } from "@/components/ui";
import { useLocale } from "@/components/layout/LocaleProvider";
import { apiFetch } from "@/lib/csrf";

interface EvaluationRun {
  id: string;
  pipelineVersion: string;
  totalCases: number;
  schemaValidityRate: number;
  urgencyAccuracy: number;
  hallucinationRate: number;
  fallbackRate: number;
  createdAt: string;
  perCaseResults: Array<{
    case_code: string;
    expected_urgency: string;
    predicted_urgency: string;
    expected_location: string | null;
    predicted_location: string | null;
    needs_human_verification: boolean;
    hallucinated: boolean;
    urgency_match: boolean;
  }>;
}

interface PromptVersionRow {
  agent: string;
  version: string;
  file: string;
}

export default function TrustPanelPage() {
  const { t } = useLocale();
  const [latestRun, setLatestRun] = useState<EvaluationRun | null>(null);
  const [totalCases, setTotalCases] = useState(0);
  const [prompts, setPrompts] = useState<PromptVersionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [toast, setToast] = useState<{ tone: "success" | "error"; message: string } | null>(null);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/v1/trust/metrics");
      const json = await res.json();
      if (res.ok && json.data) {
        setLatestRun(json.data.latest_run);
        setTotalCases(json.data.total_benchmark_cases ?? 0);
        setPrompts(json.data.prompt_versions ?? []);
      }
      setLoading(false);
    } catch {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const handleRunEval = async () => {
    setRunning(true);
    try {
      const res = await apiFetch("/api/v1/trust/evaluate", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({
          tone: "error",
          message: json.error?.message ?? "Only Supervisors, Auditors, or Admins can run evaluations.",
        });
        setRunning(false);
        return;
      }
      setLatestRun(json.data.run);
      setToast({ tone: "success", message: "Benchmark evaluation completed." });
      setRunning(false);
    } catch {
      setToast({ tone: "error", message: "Network error running benchmark." });
      setRunning(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.trust.title}</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>
            Measures schema validity, urgency accuracy, and zero-hallucination compliance across {totalCases} labelled cases.
          </p>
        </div>
        <Button
          variant="primary"
          isLoading={running}
          loadingLabel={t.trust.evaluatingBtn}
          onClick={handleRunEval}
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          {t.trust.runEvalBtn}
        </Button>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card accent="Low" interactive>
          <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
            Schema Validity
          </p>
          <p className="mt-2 text-3xl font-bold" style={{ color: "var(--color-success)" }}>
            {latestRun ? `${Math.round(latestRun.schemaValidityRate * 100)}%` : "—"}
          </p>
        </Card>
        <Card accent="Medium" interactive>
          <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
            Urgency Accuracy
          </p>
          <p className="mt-2 text-3xl font-bold" style={{ color: "var(--color-primary)" }}>
            {latestRun ? `${Math.round(latestRun.urgencyAccuracy * 100)}%` : "—"}
          </p>
        </Card>
        <Card accent={latestRun && latestRun.hallucinationRate > 0 ? "Critical" : "Low"} interactive>
          <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
            Hallucination Rate
          </p>
          <p
            className="mt-2 text-3xl font-bold"
            style={{
              color:
                latestRun && latestRun.hallucinationRate === 0
                  ? "var(--color-success)"
                  : "var(--color-error)",
            }}
          >
            {latestRun ? `${Math.round(latestRun.hallucinationRate * 100)}%` : "—"}
          </p>
        </Card>
        <Card accent="High" interactive>
          <p className="text-xs font-semibold uppercase" style={{ color: "var(--color-text-muted)" }}>
            Fallback Rate
          </p>
          <p className="mt-2 text-3xl font-bold" style={{ color: "var(--color-warning)" }}>
            {latestRun ? `${Math.round(latestRun.fallbackRate * 100)}%` : "—"}
          </p>
        </Card>
      </div>

      {/* Active Prompt Versions */}
      <Card>
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5" style={{ color: "var(--color-primary)" }} aria-hidden="true" />
          <h2 className="text-lg font-semibold">Active Modular Agent Prompt Versions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr style={{ backgroundColor: "var(--color-surface-subtle)" }}>
                <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                  Agent Stage
                </th>
                <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                  Version
                </th>
                <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                  Template File
                </th>
              </tr>
            </thead>
            <tbody>
              {prompts.map((p) => (
                <tr key={p.agent} className="hover:bg-[var(--color-surface-subtle)]">
                  <td className="border-b px-3 py-2.5 font-semibold" style={{ borderColor: "var(--color-border)" }}>
                    {p.agent}
                  </td>
                  <td className="font-mono-code border-b px-3 py-2.5" style={{ borderColor: "var(--color-border)" }}>
                    {p.version}
                  </td>
                  <td className="font-mono-code border-b px-3 py-2.5 text-xs" style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}>
                    {p.file}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Benchmark Case Results */}
      <Card>
        <h2 className="mb-3 text-lg font-semibold">Latest Labelled Benchmark Results</h2>
        {loading ? (
          <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading evaluation results">
            {[1, 2, 3].map((n) => (
              <div key={n} className="grid grid-cols-4 gap-3">
                <div className="cs-shimmer h-5 rounded-[var(--radius-sm)]" />
                <div className="cs-shimmer h-5 rounded-[var(--radius-sm)]" />
                <div className="cs-shimmer h-5 rounded-[var(--radius-sm)]" />
                <div className="cs-shimmer h-5 rounded-[var(--radius-sm)]" />
              </div>
            ))}
          </div>
        ) : !latestRun ? (
          <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
            No evaluation run yet. Supervisors or Auditors can click &ldquo;Run Benchmark Evaluation&rdquo; above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr style={{ backgroundColor: "var(--color-surface-subtle)" }}>
                  <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                    Case
                  </th>
                  <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                    Expected / Predicted Urgency
                  </th>
                  <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                    Expected / Predicted Location
                  </th>
                  <th className="border-b px-3 py-2 text-xs uppercase" style={{ borderColor: "var(--color-border)" }}>
                    Hallucination
                  </th>
                </tr>
              </thead>
              <tbody>
                {(Array.isArray(latestRun.perCaseResults) ? latestRun.perCaseResults : []).map((row) => (
                  <tr key={row.case_code} className="hover:bg-[var(--color-surface-subtle)]">
                    <td className="font-mono-code border-b px-3 py-2.5 font-semibold" style={{ borderColor: "var(--color-border)" }}>
                      {row.case_code}
                    </td>
                    <td className="border-b px-3 py-2.5" style={{ borderColor: "var(--color-border)" }}>
                      <span>{row.expected_urgency}</span> &rarr;{" "}
                      <Badge tone={row.urgency_match ? "success" : "warning"}>
                        {row.predicted_urgency}
                      </Badge>
                    </td>
                    <td className="border-b px-3 py-2.5 text-xs" style={{ borderColor: "var(--color-border)" }}>
                      {row.expected_location ?? "null"} &rarr; {row.predicted_location ?? "null"}
                    </td>
                    <td className="border-b px-3 py-2.5" style={{ borderColor: "var(--color-border)" }}>
                      <Badge tone={row.hallucinated ? "error" : "success"}>
                        {row.hallucinated ? "Hallucinated" : "0 Hallucination"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast tone={toast.tone} message={toast.message} onDismiss={() => setToast(null)} />
        </div>
      )}
    </div>
  );
}
