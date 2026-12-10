"use client";

import React from "react";
import { Building2, MapPin } from "lucide-react";
import { latLonToWorldPx } from "@/lib/geo";
import type { MapNearbyFacility, MapPinIncident } from "@/components/map/VerifiedIncidentMap";

const URGENCY_COLOR: Record<string, string> = {
  Critical: "var(--color-error)",
  High: "var(--color-warning)",
  Medium: "var(--color-primary)",
  Low: "var(--color-secondary)",
};

interface MapOverlaysProps {
  incidents: MapPinIncident[];
  facilities: MapNearbyFacility[];
  selected: MapPinIncident | null;
  showRadius: boolean;
  r1km: number;
  r2km: number;
  selectedLeft: number;
  selectedTop: number;
  centerWorld: { x: number; y: number };
  viewportSize: { width: number; height: number };
  zoom: number;
  onSelectPin: (item: MapPinIncident) => void;
}

/**
 * Renders 1-2 km concentric rescue rings, nearby emergency facilities, and interactive verified incident pins.
 */
export function MapOverlays({
  incidents,
  facilities,
  selected,
  showRadius,
  r1km,
  r2km,
  selectedLeft,
  selectedTop,
  centerWorld,
  viewportSize,
  zoom,
  onSelectPin,
}: MapOverlaysProps) {
  return (
    <>
      {showRadius && selected && r2km >= 16 && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <circle
            cx={selectedLeft}
            cy={selectedTop}
            r={r2km}
            fill="rgba(59, 130, 246, 0.08)"
            stroke="#3B82F6"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <circle
            cx={selectedLeft}
            cy={selectedTop}
            r={r1km}
            fill="rgba(239, 68, 68, 0.08)"
            stroke="#EF4444"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <text x={selectedLeft + 6} y={selectedTop - r1km + 12} fontSize="11" fontWeight="700" fill="#EF4444">
            1 km
          </text>
          <text x={selectedLeft + 6} y={selectedTop - r2km + 12} fontSize="11" fontWeight="700" fill="#3B82F6">
            2 km
          </text>
        </svg>
      )}

      {facilities.map((fac) => {
        const pt = latLonToWorldPx(fac.latitude, fac.longitude, zoom);
        const left = viewportSize.width / 2 + (pt.x - centerWorld.x);
        const top = viewportSize.height / 2 + (pt.y - centerWorld.y);

        return (
          <div
            key={fac.id}
            title={`${fac.name} (${fac.category}, ${fac.distance_km} km)`}
            className="pointer-events-auto absolute z-10 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${left}px`, top: `${top}px` }}
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full border border-white shadow"
              style={{ backgroundColor: "var(--color-success)" }}
            >
              <Building2 className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            </span>
          </div>
        );
      })}

      {incidents.map((item) => {
        const pt = latLonToWorldPx(item.latitude, item.longitude, zoom);
        const left = viewportSize.width / 2 + (pt.x - centerWorld.x);
        const top = viewportSize.height / 2 + (pt.y - centerWorld.y);
        const isSelected = selected?.id === item.id;
        const pinColor = URGENCY_COLOR[item.urgency] ?? "var(--color-primary)";

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectPin(item)}
            aria-pressed={isSelected}
            aria-label={`${item.short_code} ${item.location_verified}`}
            className="absolute z-10 min-h-[40px] min-w-[40px] -translate-x-1/2 -translate-y-full transition-transform hover:scale-110"
            style={{ left: `${left}px`, top: `${top}px` }}
          >
            <div className="flex flex-col items-center">
              <span
                className="font-mono-code mb-1 rounded-[var(--radius-sm)] border px-1.5 py-0.5 text-[11px] font-bold shadow"
                style={{
                  backgroundColor: "var(--color-surface)",
                  borderColor: isSelected ? "var(--color-primary)" : "var(--color-border)",
                  color: "var(--color-text)",
                }}
              >
                {item.short_code}
              </span>
              <span
                className="relative flex h-8 w-8 items-center justify-center rounded-full border-2 border-white shadow-md"
                style={{
                  backgroundColor: pinColor,
                  outline: isSelected ? "3px solid var(--color-primary)" : "none",
                  boxShadow:
                    item.urgency === "Critical"
                      ? "0 0 14px 2px color-mix(in srgb, var(--color-error) 55%, transparent)"
                      : undefined,
                }}
              >
                {item.urgency === "Critical" && (
                  <span
                    className="cs-beacon-ring pointer-events-none absolute -inset-1 rounded-full"
                    style={{ backgroundColor: "var(--color-error)" }}
                    aria-hidden="true"
                  />
                )}
                <MapPin className="relative z-10 h-4 w-4 text-white" aria-hidden="true" />
              </span>
            </div>
          </button>
        );
      })}
    </>
  );
}
