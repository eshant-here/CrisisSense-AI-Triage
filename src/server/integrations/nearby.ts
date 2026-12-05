export interface NearbyFacility {
  id: string;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  distance_km: number;
}

interface FacilityCacheEntry {
  expiresAt: number;
  items: NearbyFacility[];
}

const FACILITY_CACHE = new Map<string, FacilityCacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * Computes great-circle Haversine distance in kilometers between two WGS84 points.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export function clearNearbyCacheForTest(): void {
  FACILITY_CACHE.clear();
}

/**
 * Fetches nearby hospitals, shelters, schools, fire stations, and police posts within 2 km
 * of a human-verified coordinate using OpenStreetMap Overpass API.
 * Fails safely to [] on timeout/error so map rendering never breaks.
 */
export async function fetchNearbyEmergencyFacilities(
  latitude: number,
  longitude: number,
  radiusMeters = 2000,
  options?: { bypassTestGuard?: boolean }
): Promise<NearbyFacility[]> {
  if (process.env.VITEST === "true" && !options?.bypassTestGuard) {
    return [];
  }

  const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)},${radiusMeters}`;
  const cached = FACILITY_CACHE.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.items;
  }

  const query = `
    [out:json][timeout:4];
    (
      node["amenity"~"hospital|clinic|school|shelter|fire_station|police"](around:${radiusMeters},${latitude},${longitude});
      way["amenity"~"hospital|clinic|school|shelter|fire_station|police"](around:${radiusMeters},${latitude},${longitude});
    );
    out center 15;
  `;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return [];
    const json = (await res.json()) as {
      elements?: Array<{
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: { name?: string; amenity?: string };
      }>;
    };

    const items: NearbyFacility[] = [];
    for (const el of json.elements ?? []) {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      const name = el.tags?.name?.trim();
      const category = el.tags?.amenity ?? "facility";
      if (typeof lat !== "number" || typeof lon !== "number" || !name) continue;

      items.push({
        id: String(el.id),
        name,
        category,
        latitude: lat,
        longitude: lon,
        distance_km: haversineDistanceKm(latitude, longitude, lat, lon),
      });
    }

    items.sort((a, b) => a.distance_km - b.distance_km);
    const topItems = items.slice(0, 8);

    FACILITY_CACHE.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      items: topItems,
    });

    return topItems;
  } catch {
    return [];
  }
}
