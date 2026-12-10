"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Building2, MapPin, Radio } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { apiFetch } from "@/lib/csrf";
import { useLocale } from "@/components/layout/LocaleProvider";
import {
  MapNearbyFacility,
  MapPinIncident,
  VerifiedIncidentMap,
} from "@/components/map/VerifiedIncidentMap";

interface NearbyIncidentSummary {
  id: string;
  short_code: string;
  urgency: string;
  location_verified: string | null;
  people_count: number | null;
  distance_km: number;
}

export default function VerifiedMapPage() {
  const { t } = useLocale();
  const [plotted, setPlotted] = useState<MapPinIncident[]>([]);
  const [excludedCount, setExcludedCount] = useState(0);
  const [selected, setSelected] = useState<MapPinIncident | null>(null);
  const [nearbyIncidents, setNearbyIncidents] = useState<NearbyIncidentSummary[]>([]);
  const [nearbyFacilities, setNearbyFacilities] = useState<MapNearbyFacility[]>([]);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch("/api/v1/map/incidents")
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

  useEffect(() => {
    if (!selected) {
      setNearbyIncidents([]);
      setNearbyFacilities([]);
      return;
    }

    let active = true;
    setLoadingNearby(true);
    apiFetch(`/api/v1/map/nearby?incident_id=${encodeURIComponent(selected.id)}`)
      .then(async (res) => {
        if (!res.ok) {
          if (active) {
            setNearbyIncidents([]);
            setNearbyFacilities([]);
            setLoadingNearby(false);
          }
          return;
        }
        const json = await res.json();
        if (active) {
          setNearbyIncidents(json.data?.nearby_incidents ?? []);
          setNearbyFacilities(json.data?.nearby_facilities ?? []);
          setLoadingNearby(false);
        }
      })
      .catch(() => {
        if (active) setLoadingNearby(false);
      });

    return () => {
      active = false;
    };
  }, [selected]);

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

      {loading && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true" aria-label="Loading tactical map">
          <div className="flex flex-col gap-4 lg:col-span-5">
            {[1, 2, 3].map((n) => (
              <Card key={n}>
                <div className="flex flex-col gap-2.5">
                  <div className="cs-shimmer h-5 w-40 rounded-[var(--radius-sm)]" />
                  <div className="cs-shimmer h-4 w-full rounded-[var(--radius-sm)]" />
                  <div className="cs-shimmer h-4 w-2/3 rounded-[var(--radius-sm)]" />
                </div>
              </Card>
            ))}
          </div>
          <div className="lg:col-span-7">
            <Card>
              <div className="cs-shimmer h-[420px] w-full rounded-[var(--radius-md)]" />
            </Card>
          </div>
        </div>
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Verified List & 1-2 km Nearby Context */}
          <div className="flex flex-col gap-4 lg:col-span-5">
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
                    style={isSelected ? { borderColor: "var(--color-primary)" } : undefined}
                  >
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        aria-pressed={isSelected}
                        className="flex min-h-[40px] w-full flex-col gap-2 text-left"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge tone={item.urgency.toLowerCase() as "critical" | "high" | "medium" | "low"}>
                              {item.urgency.toUpperCase()}
                            </Badge>
                            <span className="font-mono-code text-sm font-semibold">{item.short_code}</span>
                          </div>
                          <Badge tone="success">Verified Pin</Badge>
                        </div>
                        <p className="flex items-center gap-1.5 text-sm font-semibold">
                          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                          {item.location_verified}
                        </p>
                        <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                          {item.reason}
                        </p>
                      </button>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-code" style={{ color: "var(--color-text-muted)" }}>
                          {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                        </span>
                        <Link
                          href={`/incidents/${item.id}`}
                          className="inline-flex min-h-[40px] items-center font-semibold"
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

            {/* 1-2 km Situational Context Panel */}
            {selected && (
              <Card>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <Radio className="h-4 w-4" style={{ color: "var(--color-primary)" }} aria-hidden="true" />
                    2 km Zone Around {selected.short_code}
                  </span>
                  <Badge tone="neutral">Advisory Context</Badge>
                </div>

                {loadingNearby ? (
                  <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                    Scanning 2 km zone for adjacent incidents &amp; relief facilities...
                  </p>
                ) : (
                  <div className="flex flex-col gap-3 text-xs">
                    <div>
                      <p className="font-semibold" style={{ color: "var(--color-text)" }}>
                        Nearby Verified Incidents ({nearbyIncidents.length})
                      </p>
                      {nearbyIncidents.length === 0 ? (
                        <p className="mt-1" style={{ color: "var(--color-text-muted)" }}>
                          No other verified incidents within 2 km.
                        </p>
                      ) : (
                        <ul className="mt-1 flex flex-col gap-1">
                          {nearbyIncidents.map((ni) => (
                            <li key={ni.id} className="flex items-center justify-between">
                              <Link
                                href={`/incidents/${ni.id}`}
                                className="font-mono-code font-semibold"
                                style={{ color: "var(--color-primary)" }}
                              >
                                {ni.short_code} ({ni.urgency})
                              </Link>
                              <span style={{ color: "var(--color-text-muted)" }}>
                                {ni.distance_km} km
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="border-t pt-2" style={{ borderColor: "var(--color-border)" }}>
                      <p className="flex items-center gap-1 font-semibold" style={{ color: "var(--color-text)" }}>
                        <Building2 className="h-3.5 w-3.5" style={{ color: "var(--color-success)" }} aria-hidden="true" />
                        Nearby Shelters &amp; Medical Posts ({nearbyFacilities.length})
                      </p>
                      {nearbyFacilities.length === 0 ? (
                        <p className="mt-1" style={{ color: "var(--color-text-muted)" }}>
                          No mapped facilities returned (or Overpass unavailable).
                        </p>
                      ) : (
                        <ul className="mt-1 flex flex-col gap-1">
                          {nearbyFacilities.map((fac) => (
                            <li key={fac.id} className="flex items-center justify-between gap-2">
                              <span className="truncate">
                                {fac.name}{" "}
                                <span style={{ color: "var(--color-text-muted)" }}>
                                  ({fac.category.replace("_", " ")})
                                </span>
                              </span>
                              <span className="font-mono-code shrink-0" style={{ color: "var(--color-text-muted)" }}>
                                {fac.distance_km} km
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            )}
          </div>

          {/* Interactive Street + Satellite + NASA Map View */}
          <div className="lg:col-span-7">
            <Card className="h-full">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">Verified Incident Map &amp; 1–2 km Zone</h2>
                <span className="font-mono-code text-xs" style={{ color: "var(--color-text-muted)" }}>
                  Drag to pan &bull; +/- to zoom
                </span>
              </div>
              <VerifiedIncidentMap
                incidents={plotted}
                selected={selected}
                onSelect={setSelected}
                facilities={nearbyFacilities}
              />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
