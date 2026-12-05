import { resolveVerifiedCoordinates } from "./geocoder";

export type WeatherSeverity3d = "EXTREME" | "MODERATE" | "LIGHT" | "DRY";

export interface WeatherContext3d {
  locationLabel: string;
  latitude: number;
  longitude: number;
  rain3dMm: number;
  maxWindKmh: number;
  severityLevel: WeatherSeverity3d;
  summary: string;
  source: "open-meteo";
}

interface CacheEntry {
  expiresAt: number;
  value: WeatherContext3d;
}

const WEATHER_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

export function classifyWeather3d(rain3dMm: number, maxWindKmh: number): WeatherSeverity3d {
  if (rain3dMm >= 100 || maxWindKmh >= 60) return "EXTREME";
  if (rain3dMm >= 35 || maxWindKmh >= 40) return "MODERATE";
  if (rain3dMm >= 5) return "LIGHT";
  return "DRY";
}

export function clearWeatherCacheForTest(): void {
  WEATHER_CACHE.clear();
}

/**
 * Fetches past 3 days of rainfall (mm) and max wind speed (km/h) from Open-Meteo
 * ONLY when a concrete location string exists (zero-hallucination rule).
 * Fails safely to null on timeout or network error so triage never blocks.
 */
export async function fetchPast3DaysWeather(
  locationText: string | null | undefined,
  options?: { bypassTestGuard?: boolean }
): Promise<WeatherContext3d | null> {
  if (!locationText || locationText.trim().length < 2) {
    return null;
  }

  // Keep offline Vitest suites fast unless explicitly testing weather with mocked fetch
  if (process.env.VITEST === "true" && !options?.bypassTestGuard) {
    return null;
  }

  const coords = await resolveVerifiedCoordinates(locationText);
  if (!coords) {
    return null;
  }

  const cacheKey = `${coords.latitude.toFixed(2)},${coords.longitude.toFixed(2)}`;
  const cached = WEATHER_CACHE.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.value;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}` +
      `&daily=precipitation_sum,wind_speed_10m_max&past_days=3&forecast_days=1&timezone=auto`;

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) return null;

    const json = (await res.json()) as {
      daily?: {
        precipitation_sum?: Array<number | null>;
        wind_speed_10m_max?: Array<number | null>;
      };
    };

    const precipList = (json.daily?.precipitation_sum ?? []).slice(0, 3);
    const windList = (json.daily?.wind_speed_10m_max ?? []).slice(0, 3);

    const rain3dMm = Number(
      precipList.reduce<number>((sum, val) => sum + (typeof val === "number" ? val : 0), 0).toFixed(1)
    );
    const maxWindKmh = Number(
      windList.reduce<number>((max, val) => Math.max(max, typeof val === "number" ? val : 0), 0).toFixed(1)
    );

    const severityLevel = classifyWeather3d(rain3dMm, maxWindKmh);
    const summary = `${rain3dMm} mm rain & ${maxWindKmh} km/h peak wind over past 3 days (${severityLevel})`;

    const context: WeatherContext3d = {
      locationLabel: coords.displayName,
      latitude: coords.latitude,
      longitude: coords.longitude,
      rain3dMm,
      maxWindKmh,
      severityLevel,
      summary,
      source: "open-meteo",
    };

    WEATHER_CACHE.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      value: context,
    });

    return context;
  } catch {
    return null;
  }
}
