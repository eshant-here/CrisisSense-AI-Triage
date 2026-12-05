"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, MapPin } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { useLocale } from "@/components/layout/LocaleProvider";
import { MapPinIncident, VerifiedIncidentMap } from "@/components/map/VerifiedIncidentMap";

export default function VerifiedMapPage() {
  const { t } = useLocale();
  const [plotted, setPlotted] = useState<MapPinIncident[]>([]);
  const [excludedCount, setExcludedCount] = useState(0);
  const [selected, setSelected] = useState<MapPinIncident | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/map/incidents")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setError(json.error?.message ?? "Failed to load verified incidents.");
          setLoading(false);
          return;
        }
        const items = json.data?.plotted_incidents ?? [];
        setPlotted(items);
        setExcludedCount(json.data?.excluded_unverified_count ?? 0);
        if (items.length > 0) setSelected(items[0]);
        setLoading(false);
      })
      .catch(() => {
        setError("Network error loading map incidents.");
        setLoading(false);
      });
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.map.title}</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>
            {t.map.subtitle}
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
          {t.common.backToQueue}
        </Link>
      </div>

      {/* Explicit Exclusion Banner */}
      <div
        role="status"
        className="flex items-center gap-2 rounded-[var(--radius-md)] border px-4 py-3 text-sm font-medium"
        style={{
          backgroundColor: "var(--color-warning-bg)",
          borderColor: "var(--color-warning)",
          color: "var(--color-warning)",
        }}
      >
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Plotting <strong>{plotted.length}</strong> verified incident(s).{" "}
          <strong>{excludedCount}</strong> incident(s) with missing or unverified locations are excluded from map and remain in Queue.
        </span>
      </div>

      {error && (
        <Card>
          <p className="text-sm font-medium" style={{ color: "var(--color-error)" }}>
            {error}
          </p>
        </Card>
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Verified List */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            {plotted.length === 0 ? (
              <Card>
                <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
                  No verified geocoded incidents yet. Confirm or Edit an incident location in the Queue to plot it.
                </p>
              </Card>
            ) : (
              plotted.map((item) => {
                const isSelected = selected?.id === item.id;
                return (
                  <Card
                    key={item.id}
                    accent={item.urgency}
                    interactive
                    onClick={() => setSelected(item)}
                    className="cursor-pointer"
                    style={isSelected ? { borderColor: "var(--color-primary)" } : undefined}
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge tone={item.urgency.toLowerCase() as "critical" | "high" | "medium" | "low"}>
                            {item.urgency.toUpperCase()}
                          </Badge>
                          <span className="font-mono-code text-sm font-semibold">{item.short_code}</span>
                        </div>
                        <Badge tone="success">Verified Pin</Badge>
                      </div>
                      <p className="flex items-center gap-1.5 text-sm font-semibold">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        {item.location_verified}
                      </p>
                      <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                        {item.reason}
                      </p>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-code" style={{ color: "var(--color-text-muted)" }}>
                          {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                        </span>
                        <Link
                          href={`/incidents/${item.id}`}
                          className="font-semibold"
                          style={{ color: "var(--color-primary)" }}
                        >
                          Open Detail &rarr;
                        </Link>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>

          {/* Interactive OpenStreetMap View */}
          <div className="lg:col-span-7">
            <Card className="h-full">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">Verified Incident Street Map</h2>
                <span className="font-mono-code text-xs" style={{ color: "var(--color-text-muted)" }}>
                  Drag to pan &bull; +/- to zoom
                </span>
              </div>
              <VerifiedIncidentMap
                incidents={plotted}
                selected={selected}
                onSelect={setSelected}
              />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
