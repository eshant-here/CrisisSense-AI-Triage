// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  classifyWeather3d,
  clearWeatherCacheForTest,
  fetchPast3DaysWeather,
} from "@/server/integrations/weather";
import { runPrioritizerAgent } from "@/server/agents/prioritizer";
import { runAuditorAgent } from "@/server/agents/auditor";

describe("3-Day Open-Meteo Weather Corroboration", () => {
  beforeEach(() => {
    clearWeatherCacheForTest();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("never fetches weather when location is null or missing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await fetchPast3DaysWeather(null, { bypassTestGuard: true });
    expect(res).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("classifies 3-day extreme rainfall and boosts Prioritizer severity score", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          daily: {
            precipitation_sum: [48.5, 62.0, 35.5, 10.0, 5.0],
            wind_speed_10m_max: [42, 55, 38, 20, 18],
          },
        }),
        { status: 200 }
      )
    );

    const weather = await fetchPast3DaysWeather("Silchar, Assam", { bypassTestGuard: true });
    expect(weather).not.toBeNull();
    expect(weather!.rain3dMm).toBe(146);
    expect(weather!.severityLevel).toBe("EXTREME");

    const prio = runPrioritizerAgent(
      {
        language: "hi-en-mixed",
        location: "Silchar, Assam",
        people_count: 5,
        injuries: null,
        resources_needed: ["rescue_boat"],
        urgency: "Critical",
        confidence: 0.9,
        reason: "Five people trapped by rising floodwaters.",
      },
      "Silchar Assam flood 5 people trapped",
      weather
    );

    expect(prio.weatherCorroborated).toBe(true);
    expect(prio.reason).toContain("Corroborated by 3-day weather");
    expect(prio.severityScore).toBeGreaterThanOrEqual(85);
  });

  it("flags dry-weather anomaly in Auditor without discarding report", () => {
    const dryWeather = {
      locationLabel: "Kolkata",
      latitude: 22.57,
      longitude: 88.36,
      rain3dMm: 0,
      maxWindKmh: 12,
      severityLevel: classifyWeather3d(0, 12),
      forecastRain48hMm: 0,
      forecastMaxWind48hKmh: 10,
      incomingStormRisk: "LOW" as const,
      summary: "0 mm rain & 12 km/h peak wind over past 3 days (DRY)",
      source: "open-meteo" as const,
    };

    const audited = runAuditorAgent({
      extraction: {
        language: "en",
        location: "Salt Lake Sector V",
        people_count: null,
        injuries: null,
        resources_needed: ["rescue_boat"],
        urgency: "High",
        confidence: 0.85,
        reason: "Cyclone flood reported.",
      },
      maskedText: "Cyclone flood water everywhere in Salt Lake Sector V",
      isFallback: false,
      injectionFlagged: false,
      weather: dryWeather,
    });

    expect(audited.needsHumanVerification).toBe(true);
    expect(audited.flags).toContain("WEATHER_ANOMALY_DRY_3D");
  });

  it("fails safely to null if Open-Meteo errors or times out", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Network down"));
    const weather = await fetchPast3DaysWeather("Guwahati, Assam", { bypassTestGuard: true });
    expect(weather).toBeNull();
  });
});
