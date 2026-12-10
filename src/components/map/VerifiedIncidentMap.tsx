"use client";

import React, { useEffect, useRef, useState } from "react";
import { Layers, LocateFixed, Minus, Plus } from "lucide-react";
import { Badge } from "@/components/ui";
import { MapOverlays } from "@/components/map/MapOverlays";
import {
  MapLayerMode,
  computeVisibleTiles,
  getNasaBackupTileUrl,
  getTileUrl,
  latLonToWorldPx,
  metersPerPixel,
  worldPxToLatLon,
} from "@/lib/geo";

export type { MapLayerMode };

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

export interface MapNearbyFacility {
  id: string;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  distance_km: number;
}

interface VerifiedIncidentMapProps {
  incidents: MapPinIncident[];
  selected: MapPinIncident | null;
  onSelect: (item: MapPinIncident) => void;
  facilities?: MapNearbyFacility[];
}

export function VerifiedIncidentMap({
  incidents,
  selected,
  onSelect,
  facilities = [],
}: VerifiedIncidentMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 720, height: 440 });
  const [layer, setLayer] = useState<MapLayerMode>("street");
  const [zoom, setZoom] = useState(14);
  const [showRadius, setShowRadius] = useState(true);
  const [center, setCenter] = useState<{ lat: number; lon: number }>({
    lat: selected?.latitude ?? incidents[0]?.latitude ?? 22.5735,
    lon: selected?.longitude ?? incidents[0]?.longitude ?? 88.4331,
  });
  const [dragStart, setDragStart] = useState<{ x: number; y: number; cx: number; cy: number } | null>(
    null
  );
  const [tileErrors, setTileErrors] = useState(0);

  const maxZoom = layer === "nasa_daily" ? 9 : 17;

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
        height: el.clientHeight || 440,
      });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const switchLayer = (nextLayer: MapLayerMode) => {
    setTileErrors(0);
    setLayer(nextLayer);
    if (nextLayer === "nasa_daily") {
      setZoom((z) => Math.min(9, z));
    } else if (nextLayer === "satellite") {
      setZoom((z) => Math.max(14, Math.min(17, z)));
    } else {
      setZoom((z) => (z < 11 ? 14 : z));
    }
  };

  const centerWorld = latLonToWorldPx(center.lat, center.lon, zoom);
  const tiles = computeVisibleTiles({
    centerLat: center.lat,
    centerLon: center.lon,
    zoom,
    width: size.width,
    height: size.height,
  });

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
      setZoom(layer === "nasa_daily" ? 9 : 14);
    }
  };

  // Compute 1 km and 2 km pixel radii centered on selected pin
  const selectedPx = selected ? latLonToWorldPx(selected.latitude, selected.longitude, zoom) : null;
  const selectedLeft = selectedPx ? size.width / 2 + (selectedPx.x - centerWorld.x) : 0;
  const selectedTop = selectedPx ? size.height / 2 + (selectedPx.y - centerWorld.y) : 0;
  const mpp = selected ? metersPerPixel(selected.latitude, zoom) : 10;
  const r1km = Math.round(1000 / mpp);
  const r2km = Math.round(2000 / mpp);

  return (
    <div className="flex flex-col gap-3">
      {/* Layer & Radius Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Map imagery layer"
          className="inline-flex items-center gap-1 rounded-[var(--radius-md)] border p-1"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
          }}
        >
          <Layers className="ml-1.5 mr-1 h-3.5 w-3.5" style={{ color: "var(--color-text-muted)" }} aria-hidden="true" />
          {(
            [
              { id: "street", label: "Street (OSM)" },
              { id: "satellite", label: "Satellite (High-Res)" },
              { id: "nasa_daily", label: "NASA Daily" },
            ] as const
          ).map((item) => {
            const active = layer === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchLayer(item.id)}
                aria-pressed={active}
                className="min-h-[40px] rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: active ? "var(--color-primary)" : "transparent",
                  color: active ? "#F8FAFC" : "var(--color-text-muted)",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowRadius((v) => !v)}
          aria-pressed={showRadius}
          className="min-h-[40px] rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: showRadius ? "var(--color-surface-subtle)" : "transparent",
            borderColor: showRadius ? "var(--color-primary)" : "var(--color-border)",
            color: showRadius ? "var(--color-primary)" : "var(--color-text-muted)",
          }}
        >
          {showRadius ? "1–2 km Rescue Rings: ON" : "1–2 km Rescue Rings: OFF"}
        </button>
      </div>

      {/* Layer Context Note */}
      {layer !== "street" && (
        <div
          className="rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-medium"
          style={{
            backgroundColor: "var(--color-surface-subtle)",
            borderColor: "var(--color-border)",
            color: "var(--color-text-muted)",
          }}
        >
          {layer === "satellite"
            ? "Satellite Reference (Esri World Imagery): High-resolution terrain/buildings for 1–2 km rescue routing. Pre-disaster imagery — verify live flood depth in field."
            : "NASA GIBS Daily MODIS (Latest Available Pass): Near-real-time regional optical pass (250m resolution, max zoom 9). Thick storm clouds may obscure ground."}
        </div>
      )}

      {/* Map Viewport */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative h-[440px] w-full select-none overflow-hidden rounded-[var(--radius-md)] border"
        style={{
          backgroundColor: "var(--color-surface-subtle)",
          borderColor: "var(--color-border)",
          cursor: dragStart ? "grabbing" : "grab",
          touchAction: "none",
        }}
        role="region"
        aria-label="Interactive verified incidents map"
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

        {/* Map Tiles */}
        {tiles.map((tile) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${layer}-${zoom}-${tile.tx}-${tile.ty}`}
            src={getTileUrl(layer, zoom, tile.tx, tile.ty)}
            alt=""
            draggable={false}
            onError={(e) => {
              const img = e.currentTarget as HTMLImageElement;
              if (layer === "nasa_daily" && img.dataset.fallbackTried !== "1") {
                img.dataset.fallbackTried = "1";
                img.src = getNasaBackupTileUrl(zoom, tile.tx, tile.ty);
                return;
              }
              img.style.display = "none";
              setTileErrors((c) => c + 1);
            }}
            className="pointer-events-none absolute h-[256px] w-[256px] max-w-none"
            style={{
              left: `${tile.left}px`,
              top: `${tile.top}px`,
            }}
          />
        ))}

        {tileErrors > 0 && (
          <div
            role="status"
            className="pointer-events-auto absolute left-3 top-3 z-20 rounded-[var(--radius-md)] border px-2.5 py-1.5 text-[11px] font-medium"
            style={{
              backgroundColor: "var(--color-warning-bg)",
              borderColor: "var(--color-warning)",
              color: "var(--color-warning)",
            }}
          >
            {layer === "nasa_daily"
              ? "Some NASA GIBS tiles are unavailable offline or blocked; try Street (OSM) or Satellite."
              : "Map tiles failed to load (network offline or tile server blocked)."}
          </div>
        )}

        <MapOverlays
          incidents={incidents}
          facilities={facilities}
          selected={selected}
          showRadius={showRadius}
          r1km={r1km}
          r2km={r2km}
          selectedLeft={selectedLeft}
          selectedTop={selectedTop}
          centerWorld={centerWorld}
          viewportSize={size}
          zoom={zoom}
          onSelectPin={(item) => {
            onSelect(item);
            setCenter({ lat: item.latitude, lon: item.longitude });
          }}
        />

        {/* Map Controls */}
        <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTileErrors(0);
              setZoom((z) => Math.min(maxZoom, z + 1));
            }}
            aria-label="Zoom in"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border shadow-sm"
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
            onClick={() => {
              setTileErrors(0);
              setZoom((z) => Math.max(5, z - 1));
            }}
            aria-label="Zoom out"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border shadow-sm"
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border shadow-sm"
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

        {/* Attribution */}
        <div
          className="pointer-events-auto absolute bottom-2 right-2 z-20 rounded px-1.5 py-0.5 text-[10px]"
          style={{
            backgroundColor: "var(--color-surface)",
            color: "var(--color-text-muted)",
          }}
        >
          {layer === "satellite"
            ? "Esri World Imagery"
            : layer === "nasa_daily"
              ? "NASA GIBS MODIS"
              : "© OpenStreetMap"}{" "}
          | z={zoom}
        </div>
      </div>
    </div>
  );
}
