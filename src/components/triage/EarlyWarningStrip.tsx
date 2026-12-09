"use client";

import React from "react";
import { CloudLightning, TrendingUp } from "lucide-react";
import { Badge, Card } from "@/components/ui";

export interface EarlyWarningZone {
  zone: string;
  incident_count: number;
  total_reports: number;
  total_people_reported: number;
  top_resources: Array<{ resource: string; count: number }>;
  surge_level: "SURGE_ALERT" | "WATCH" | "NORMAL";
  forecast_rain_48h_mm: number | null;
  forecast_wind_48h_kmh: number | null;
  incoming_storm_risk: "SEVERE" | "ELEVATED" | "LOW" | "UNKNOWN";
}

interface EarlyWarningStripProps {
  zones: EarlyWarningZone[];
  layout?: "grid" | "compact";
}

export function EarlyWarningStrip({ zones, layout = "grid" }: EarlyWarningStripProps) {
  if (zones.length === 0) return null;

  const gridClass =
    layout === "compact"
      ? "grid grid-cols-1 gap-2.5"
      : "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <Card accent="High">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 shrink-0" style={{ color: "var(--color-warning)" }} aria-hidden="true" />
            <h2 className="text-sm font-semibold" style={{ color: "var(--color-text)" }}>
              Early Warning: Zone Resource Surge &amp; 48h Incoming Storm Forecast
            </h2>
          </div>
          {layout === "grid" && (
            <span className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
              Internal Citizen Stream + Open-Meteo 48h Forecast (Advisory)
            </span>
          )}
        </div>

        <div className={gridClass}>
          {zones.slice(0, 3).map((z) => (
            <div
              key={z.zone}
              className="cs-card-3d flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border p-3 text-xs"
              style={{
                background:
                  z.surge_level === "SURGE_ALERT"
                    ? "linear-gradient(135deg, color-mix(in srgb, var(--color-error) 10%, var(--color-surface-subtle)), var(--color-surface-subtle))"
                    : "var(--color-surface-subtle)",
                borderColor:
                  z.surge_level === "SURGE_ALERT"
                    ? "color-mix(in srgb, var(--color-error) 45%, var(--color-border))"
                    : "var(--color-border)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold" style={{ color: "var(--color-text)" }}>
                  {z.zone}
                </span>
                <Badge
                  tone={
                    z.surge_level === "SURGE_ALERT"
                      ? "critical"
                      : z.surge_level === "WATCH"
                        ? "warning"
                        : "neutral"
                  }
                  pulse={z.surge_level === "SURGE_ALERT"}
                >
                  {z.surge_level === "SURGE_ALERT"
                    ? "SURGE"
                    : z.surge_level === "WATCH"
                      ? "WATCH"
                      : "NORMAL"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2" style={{ color: "var(--color-text-muted)" }}>
                <span>{z.total_reports} report(s)</span>
                {z.total_people_reported > 0 && <span>&bull; {z.total_people_reported} people</span>}
              </div>

              {z.top_resources.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {z.top_resources.map((r) => (
                    <Badge key={r.resource} tone="neutral">
                      {r.resource} ({r.count})
                    </Badge>
                  ))}
                </div>
              )}

              <div
                className="flex items-center justify-between border-t pt-1.5 text-[11px]"
                style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}
              >
                <span className="inline-flex items-center gap-1">
                  <CloudLightning className="h-3 w-3" aria-hidden="true" />
                  48h Forecast:{" "}
                  {z.forecast_rain_48h_mm !== null ? `${z.forecast_rain_48h_mm} mm` : "N/A"}
                </span>
                <Badge
                  tone={
                    z.incoming_storm_risk === "SEVERE"
                      ? "critical"
                      : z.incoming_storm_risk === "ELEVATED"
                        ? "warning"
                        : "neutral"
                  }
                  pulse={z.incoming_storm_risk === "SEVERE"}
                >
                  {z.incoming_storm_risk}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
