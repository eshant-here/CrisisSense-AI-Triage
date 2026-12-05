import { resolveVerifiedCoordinates } from "./geocoder";

export type WeatherSeverity3d = "EXTREME" | "MODERATE" | "LIGHT" | "DRY";
export type IncomingStormRisk48h = "SEVERE" | "ELEVATED" | "LOW";

export interface WeatherContext3d {
  locationLabel: string;
  latitude: number;
  longitude: number;
  rain3dMm: number;
  maxWindKmh: number;
  severityLevel: WeatherSeverity3d;
  forecastRain48hMm: number;
  forecastMaxWind48hKmh: number;
  incomingStormRisk: IncomingStormRisk48h;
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

export function classifyIncomingStorm48h(
  forecastRain48hMm: number,
  forecastMaxWind48hKmh: number
): IncomingStormRisk48h {
  if (forecastRain48hMm >= 75 || forecastMaxWind48hKmh >= 55) return "SEVERE";
  if (forecastRain48hMm >= 25 || forecastMaxWind48hKmh >= 35) return "ELEVATED";
  return "LOW";
}

export function clearWeatherCacheForTest(): void {
  WEATHER_CACHE.clear();
}

/**
 * Fetches past 3 days of rainfall/wind AND next 48 hours incoming storm forecast from Open-Meteo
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
      `&daily=precipitation_sum,wind_speed_10m_max&past_days=3&forecast_days=2&timezone=auto`;

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) return null;

    const json = (await res.json()) as {
      daily?: {
        precipitation_sum?: Array<number | null>;
        wind_speed_10m_max?: Array<number | null>;
      };
    };

    const allPrecip = json.daily?.precipitation_sum ?? [];
    const allWind = json.daily?.wind_speed_10m_max ?? [];

    // Open-Meteo returns past 3 days at indices 0..2 and today+tomorrow (48h) at indices 3..4
    const pastPrecip = allPrecip.slice(0, 3);
    const pastWind = allWind.slice(0, 3);
    const nextPrecip = allPrecip.slice(3, 5);
    const nextWind = allWind.slice(3, 5);

    const rain3dMm = Number(
      pastPrecip.reduce<number>((sum, val) => sum + (typeof val === "number" ? val : 0), 0).toFixed(1)
    );
    const maxWindKmh = Number(
      pastWind.reduce<number>((max, val) => Math.max(max, typeof val === "number" ? val : 0), 0).toFixed(1)
    );

    const forecastRain48hMm = Number(
      nextPrecip.reduce<number>((sum, val) => sum + (typeof val === "number" ? val : 0), 0).toFixed(1)
    );
    const forecastMaxWind48hKmh = Number(
      nextWind.reduce<number>((max, val) => Math.max(max, typeof val === "number" ? val : 0), 0).toFixed(1)
    );

    const severityLevel = classifyWeather3d(rain3dMm, maxWindKmh);
    const incomingStormRisk = classifyIncomingStorm48h(forecastRain48hMm, forecastMaxWind48hKmh);

    const baseSummary = `${rain3dMm} mm rain & ${maxWindKmh} km/h peak wind over past 3 days (${severityLevel})`;
    const summary =
      incomingStormRisk !== "LOW"
        ? `${baseSummary}; next 48h forecast: ${forecastRain48hMm} mm rain & ${forecastMaxWind48hKmh} km/h wind (${incomingStormRisk})`
        : baseSummary;

    const context: WeatherContext3d = {
      locationLabel: coords.displayName,
      latitude: coords.latitude,
      longitude: coords.longitude,
      rain3dMm,
      maxWindKmh,
      severityLevel,
      forecastRain48hMm,
      forecastMaxWind48hKmh,
      incomingStormRisk,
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
