"use client";

import React, { useEffect, useRef, useState } from "react";
import { Building2, Layers, LocateFixed, MapPin, Minus, Plus } from "lucide-react";
import { Badge } from "@/components/ui";

export type MapLayerMode = "street" | "satellite" | "nasa_daily";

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

const URGENCY_COLOR: Record<string, string> = {
  Critical: "var(--color-error)",
  High: "var(--color-warning)",
  Medium: "var(--color-primary)",
  Low: "var(--color-secondary)",
};

const TILE_SIZE = 256;

function getTileUrl(layer: MapLayerMode, z: number, tx: number, ty: number): string {
  if (layer === "satellite") {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`;
  }
  if (layer === "nasa_daily") {
    // Use "default" as the WMTS time token so NASA GIBS always serves the latest available pass,
    // regardless of client clock drift or regional pass processing lag.
    return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/${z}/${ty}/${tx}.jpg`;
  }
  return `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`;
}

function getNasaBackupTileUrl(z: number, tx: number, ty: number): string {
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/${z}/${ty}/${tx}.jpg`;
}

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

function metersPerPixel(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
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

        {/* 1 km & 2 km Concentric Rescue Radius Overlay */}
        {showRadius && selected && r2km >= 16 && (
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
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
            <text
              x={selectedLeft + 6}
              y={selectedTop - r1km + 12}
              fontSize="11"
              fontWeight="700"
              fill="#EF4444"
            >
              1 km
            </text>
            <text
              x={selectedLeft + 6}
              y={selectedTop - r2km + 12}
              fontSize="11"
              fontWeight="700"
              fill="#3B82F6"
            >
              2 km
            </text>
          </svg>
        )}

        {/* Nearby Emergency Facilities (<= 2 km) */}
        {facilities.map((fac) => {
          const pt = latLonToWorldPx(fac.latitude, fac.longitude, zoom);
          const left = size.width / 2 + (pt.x - centerWorld.x);
          const top = size.height / 2 + (pt.y - centerWorld.y);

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
                  {item.urgency === "Critical" ? (
                    <span
                      className="cs-beacon-ring pointer-events-none absolute -inset-1 rounded-full"
                      style={{ backgroundColor: "var(--color-error)" }}
                      aria-hidden="true"
                    />
                  ) : null}
                  <MapPin className="relative z-10 h-4 w-4 text-white" aria-hidden="true" />
                </span>
              </div>
            </button>
          );
        })}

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
