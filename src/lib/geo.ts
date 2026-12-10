/**
 * Pure Web-Mercator (EPSG:3857) coordinate projections and tile-layer URL builders
 * for the VerifiedIncidentMap component.
 */

export type MapLayerMode = "street" | "satellite" | "nasa_daily";

export const TILE_SIZE = 256;

export interface TileCoord {
  tx: number;
  ty: number;
  left: number;
  top: number;
}

/**
 * Resolves the primary tile URL for the active basemap layer.
 */
export function getTileUrl(layer: MapLayerMode, z: number, tx: number, ty: number): string {
  if (layer === "satellite") {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`;
  }
  if (layer === "nasa_daily") {
    // Use "default" as the WMTS time token so NASA GIBS resolves to the latest available pass,
    // regardless of client clock skew or processing latency.
    return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/${z}/${ty}/${tx}.jpg`;
  }
  return `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`;
}

/**
 * Backup NASA GIBS VIIRS TrueColor tile URL when MODIS Terra tile requests fail.
 */
export function getNasaBackupTileUrl(z: number, tx: number, ty: number): string {
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/${z}/${ty}/${tx}.jpg`;
}

/**
 * Projects WGS84 latitude/longitude into Web-Mercator pixel space at a zoom level.
 */
export function latLonToWorldPx(lat: number, lon: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const x = ((lon + 180) / 360) * scale;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale;
  return { x, y };
}

/**
 * Converts Web-Mercator pixel coordinates back into WGS84 latitude/longitude.
 */
export function worldPxToLatLon(x: number, y: number, zoom: number): { lat: number; lon: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lon = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lon };
}

/**
 * Computes ground meters represented by a single pixel at the target latitude & zoom.
 */
export function metersPerPixel(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
}

/**
 * Computes visible slippy-map tile coordinates and viewport pixel offsets.
 */
export function computeVisibleTiles(params: {
  centerLat: number;
  centerLon: number;
  zoom: number;
  width: number;
  height: number;
}): TileCoord[] {
  const { centerLat, centerLon, zoom, width, height } = params;
  const centerWorld = latLonToWorldPx(centerLat, centerLon, zoom);
  const maxTileIndex = Math.pow(2, zoom) - 1;

  const minTileX = Math.floor((centerWorld.x - width / 2) / TILE_SIZE);
  const maxTileX = Math.floor((centerWorld.x + width / 2) / TILE_SIZE);
  const minTileY = Math.floor((centerWorld.y - height / 2) / TILE_SIZE);
  const maxTileY = Math.floor((centerWorld.y + height / 2) / TILE_SIZE);

  const tiles: TileCoord[] = [];
  for (let ty = minTileY; ty <= maxTileY; ty += 1) {
    if (ty < 0 || ty > maxTileIndex) continue;
    for (let tx = minTileX; tx <= maxTileX; tx += 1) {
      const wrappedTx = ((tx % (maxTileIndex + 1)) + (maxTileIndex + 1)) % (maxTileIndex + 1);
      tiles.push({
        tx: wrappedTx,
        ty,
        left: width / 2 + (tx * TILE_SIZE - centerWorld.x),
        top: height / 2 + (ty * TILE_SIZE - centerWorld.y),
      });
    }
  }
  return tiles;
}
