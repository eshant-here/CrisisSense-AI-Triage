"use client";

import React from "react";
import { Badge, Card } from "@/components/ui";

export interface AgentTraceItem {
  id: string;
  agentName: string;
  stageOrder: number;
  promptVersion: string;
  latencyMs: number;
  status: string;
  outputPayload: unknown;
}

interface AgentTraceTimelineProps {
  modelUsed: string;
  traces: AgentTraceItem[];
}

/**
 * Numbered vertical timeline displaying outputs, prompt versions, and latencies across all 5 triage agents.
 */
export function AgentTraceTimeline({ modelUsed, traces }: AgentTraceTimelineProps) {
  return (
    <Card>
      <h2 className="mb-3 text-lg font-semibold">
        5-Agent Pipeline Trace ({modelUsed})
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
  );
}
