"use client";

import React, { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin, Minus, Plus } from "lucide-react";
import { Badge } from "@/components/ui";

export interface MapPinIncident {
  id: string;
  short_code: string;
  urgency: "Critical" | "High" | "Medium" | "Low";
  location_verified: string;
  latitude: number;
  longitude: number;
  people_count: number | null;
  reason: string;
  duplicate_count: number;
}

interface VerifiedIncidentMapProps {
  incidents: MapPinIncident[];
  selected: MapPinIncident | null;
  onSelect: (item: MapPinIncident) => void;
}

const URGENCY_COLOR: Record<string, string> = {
  Critical: "var(--color-error)",
  High: "var(--color-warning)",
  Medium: "var(--color-primary)",
  Low: "var(--color-secondary)",
};

const TILE_SIZE = 256;

function latLonToWorldPx(lat: number, lon: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const x = ((lon + 180) / 360) * scale;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale;
  return { x, y };
}

function worldPxToLatLon(x: number, y: number, zoom: number): { lat: number; lon: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lon = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lon };
}

export function VerifiedIncidentMap({
  incidents,
  selected,
  onSelect,
}: VerifiedIncidentMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 720, height: 420 });
  const [zoom, setZoom] = useState(13);
  const [center, setCenter] = useState<{ lat: number; lon: number }>({
    lat: selected?.latitude ?? incidents[0]?.latitude ?? 22.5735,
    lon: selected?.longitude ?? incidents[0]?.longitude ?? 88.4331,
  });
  const [dragStart, setDragStart] = useState<{ x: number; y: number; cx: number; cy: number } | null>(
    null
  );

  useEffect(() => {
    if (selected) {
      setCenter({ lat: selected.latitude, lon: selected.longitude });
    }
  }, [selected]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      setSize({
        width: el.clientWidth || 720,
        height: el.clientHeight || 420,
      });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const centerWorld = latLonToWorldPx(center.lat, center.lon, zoom);
  const maxTileIndex = Math.pow(2, zoom) - 1;

  const minTileX = Math.floor((centerWorld.x - size.width / 2) / TILE_SIZE);
  const maxTileX = Math.floor((centerWorld.x + size.width / 2) / TILE_SIZE);
  const minTileY = Math.floor((centerWorld.y - size.height / 2) / TILE_SIZE);
  const maxTileY = Math.floor((centerWorld.y + size.height / 2) / TILE_SIZE);

  const tiles: Array<{ tx: number; ty: number; left: number; top: number }> = [];
  for (let ty = minTileY; ty <= maxTileY; ty += 1) {
    if (ty < 0 || ty > maxTileIndex) continue;
    for (let tx = minTileX; tx <= maxTileX; tx += 1) {
      const wrappedTx = ((tx % (maxTileIndex + 1)) + (maxTileIndex + 1)) % (maxTileIndex + 1);
      tiles.push({
        tx: wrappedTx,
        ty,
        left: size.width / 2 + (tx * TILE_SIZE - centerWorld.x),
        top: size.height / 2 + (ty * TILE_SIZE - centerWorld.y),
      });
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      cx: centerWorld.x,
      cy: centerWorld.y,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    const next = worldPxToLatLon(dragStart.cx - dx, dragStart.cy - dy, zoom);
    setCenter(next);
  };

  const handlePointerUp = () => {
    setDragStart(null);
  };

  const recenter = () => {
    const target = selected ?? incidents[0];
    if (target) {
      setCenter({ lat: target.latitude, lon: target.longitude });
      setZoom(13);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="relative h-[430px] w-full select-none overflow-hidden rounded-[var(--radius-md)] border"
      style={{
        backgroundColor: "var(--color-surface-subtle)",
        borderColor: "var(--color-border)",
        cursor: dragStart ? "grabbing" : "grab",
        touchAction: "none",
      }}
      role="region"
      aria-label="Interactive OpenStreetMap of verified incidents"
    >
      {/* Subtle coordinate fallback grid behind tiles */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--color-border) 1px, transparent 1px), linear-gradient(to bottom, var(--color-border) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* OpenStreetMap Slippy Tiles */}
      {tiles.map((tile) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${zoom}-${tile.tx}-${tile.ty}-${Math.round(tile.left)}`}
          src={`https://tile.openstreetmap.org/${zoom}/${tile.tx}/${tile.ty}.png`}
          alt=""
          draggable={false}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
          className="pointer-events-none absolute h-[256px] w-[256px] max-w-none"
          style={{
            left: `${tile.left}px`,
            top: `${tile.top}px`,
          }}
        />
      ))}

      {/* Verified Incident Pins */}
      {incidents.map((item) => {
        const pt = latLonToWorldPx(item.latitude, item.longitude, zoom);
        const left = size.width / 2 + (pt.x - centerWorld.x);
        const top = size.height / 2 + (pt.y - centerWorld.y);
        const isSelected = selected?.id === item.id;
        const pinColor = URGENCY_COLOR[item.urgency] ?? "var(--color-primary)";

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelect(item);
              setCenter({ lat: item.latitude, lon: item.longitude });
            }}
            aria-label={`${item.short_code} ${item.location_verified}`}
            className="absolute z-10 -translate-x-1/2 -translate-y-full transition-transform hover:scale-110"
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
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white shadow-md"
                style={{
                  backgroundColor: pinColor,
                  outline: isSelected ? "3px solid var(--color-primary)" : "none",
                }}
              >
                <MapPin className="h-4 w-4 text-white" aria-hidden="true" />
              </span>
            </div>
          </button>
        );
      })}

      {/* Map Controls */}
      <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(17, z + 1))}
          aria-label="Zoom in"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border shadow-sm"
          style={{
            backgroundColor: "var(--color-surface)",
            borderColor: "var(--color-border)",
            color: "var(--color-text)",
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(5, z - 1))}
          aria-label="Zoom out"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border shadow-sm"
          style={{
            backgroundColor: "var(--color-surface)",
            borderColor: "var(--color-border)",
            color: "var(--color-text)",
          }}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={recenter}
          aria-label="Center on selected incident"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border shadow-sm"
          style={{
            backgroundColor: "var(--color-surface)",
            borderColor: "var(--color-border)",
            color: "var(--color-text)",
          }}
        >
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Selected Pin Card Overlay */}
      {selected && (
        <div
          className="absolute bottom-3 left-3 z-20 max-w-xs rounded-[var(--radius-md)] border p-3 text-xs"
          style={{
            backgroundColor: "var(--color-surface)",
            borderColor: "var(--color-border)",
            boxShadow: "var(--shadow-md)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-code font-bold">{selected.short_code}</span>
            <Badge tone={selected.urgency.toLowerCase() as "critical" | "high" | "medium" | "low"}>
              {selected.urgency}
            </Badge>
          </div>
          <p className="mt-1 font-semibold">{selected.location_verified}</p>
          <p className="mt-1" style={{ color: "var(--color-text-muted)" }}>
            {selected.reason}
          </p>
        </div>
      )}

      {/* OpenStreetMap Attribution */}
      <div
        className="pointer-events-auto absolute bottom-2 right-2 z-20 rounded px-1.5 py-0.5 text-[10px]"
        style={{
          backgroundColor: "var(--color-surface)",
          color: "var(--color-text-muted)",
        }}
      >
        &copy; OpenStreetMap contributors | z={zoom}
      </div>
    </div>
  );
}
