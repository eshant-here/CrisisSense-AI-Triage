"use client";

import React from "react";
import { Play } from "lucide-react";
import { Badge, Button } from "@/components/ui";

export interface ReplaySessionState {
  id: string;
  scenarioName: string;
  status: string;
  speedMultiplier: number;
  totalMessages: number;
  processedCount: number;
}

interface ReplayControlsProps {
  replaySpeed: 1 | 2 | 5;
  replaySession: ReplaySessionState | null;
  isSubmitting: boolean;
  autoRunning: boolean;
  onSpeedChange: (speed: 1 | 2 | 5) => void;
  onStartReplay: () => void;
  onToggleAutoRun: () => void;
}

/**
 * Controls for the 10-message Simulate Night replay stream at 1x, 2x, or 5x speed.
 */
export function ReplayControls({
  replaySpeed,
  replaySession,
  isSubmitting,
  autoRunning,
  onSpeedChange,
  onStartReplay,
  onToggleAutoRun,
}: ReplayControlsProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
        Replay a realistic 10-message cyclone &amp; flood night stream (code-mixed Hindi, romanized Bengali,
        duplicates, missing locations, prank, and prompt injection) into the live queue.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium" style={{ color: "var(--color-text)" }}>
          Speed:
        </span>
        {([1, 2, 5] as const).map((spd) => (
          <Button
            key={spd}
            variant={replaySpeed === spd ? "primary" : "secondary"}
            onClick={() => onSpeedChange(spd)}
          >
            {spd}x
          </Button>
        ))}
      </div>

      {replaySession && (
        <div
          className="rounded-[var(--radius-md)] border p-3 text-sm"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold">{replaySession.scenarioName}</span>
            <Badge tone={replaySession.status === "COMPLETED" ? "success" : "warning"}>
              {replaySession.status}
            </Badge>
          </div>
          <p className="mt-1 font-mono-code text-xs" style={{ color: "var(--color-text-muted)" }}>
            Processed {replaySession.processedCount} / {replaySession.totalMessages} messages
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" isLoading={isSubmitting} onClick={onStartReplay}>
          <Play className="h-4 w-4" aria-hidden="true" />
          {replaySession ? "Start New Night Replay" : "Start Simulate Night"}
        </Button>
        {replaySession && replaySession.status !== "COMPLETED" && (
          <Button variant="secondary" onClick={onToggleAutoRun}>
            {autoRunning ? "Pause Stream" : "Resume Stream"}
          </Button>
        )}
      </div>
    </div>
  );
}
