// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  classifyIncomingStorm48h,
  clearWeatherCacheForTest,
  fetchPast3DaysWeather,
} from "@/server/integrations/weather";
import { aggregateZoneDemandSurges } from "@/server/services/early-warning.service";

describe("48h Incoming Storm Forecast & Resource-Demand Surge", () => {
  beforeEach(() => {
    clearWeatherCacheForTest();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("classifies next 48h storm risk accurately", () => {
    expect(classifyIncomingStorm48h(90, 40)).toBe("SEVERE");
    expect(classifyIncomingStorm48h(20, 62)).toBe("SEVERE");
    expect(classifyIncomingStorm48h(30, 25)).toBe("ELEVATED");
    expect(classifyIncomingStorm48h(4, 15)).toBe("LOW");
  });

  it("extracts both past 3 days and next 48h forecast from Open-Meteo", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          daily: {
            precipitation_sum: [5, 10, 15, 52, 40],
            wind_speed_10m_max: [18, 22, 24, 58, 45],
          },
        }),
        { status: 200 }
      )
    );

    const w = await fetchPast3DaysWeather("Guwahati, Assam", { bypassTestGuard: true });
    expect(w).not.toBeNull();
    expect(w!.rain3dMm).toBe(30);
    expect(w!.forecastRain48hMm).toBe(92);
    expect(w!.forecastMaxWind48hKmh).toBe(58);
    expect(w!.incomingStormRisk).toBe("SEVERE");
  });

  it("aggregates resource surges per grounded zone while ignoring null locations", () => {
    const surges = aggregateZoneDemandSurges([
      {
        locationVerified: "Salt Lake Sector V, Kolkata",
        locationRaw: "Sector 5",
        urgency: "Critical",
        duplicateCount: 3,
        peopleCount: 6,
        resourcesNeeded: ["rescue_boat", "food_water"],
      },
      {
        locationVerified: null,
        locationRaw: null,
        urgency: "Critical",
        duplicateCount: 1,
        peopleCount: 4,
        resourcesNeeded: ["medical_unit"],
      },
      {
        locationVerified: null,
        locationRaw: "Howrah",
        urgency: "High",
        duplicateCount: 1,
        peopleCount: 2,
        resourcesNeeded: ["power_crew"],
      },
    ]);

    expect(surges).toHaveLength(2);
    expect(surges[0]!.zone).toBe("Salt Lake Sector V, Kolkata");
    expect(surges[0]!.surge_level).toBe("SURGE_ALERT");
    expect(surges[0]!.total_reports).toBe(3);
    expect(surges[0]!.top_resources[0]!.resource).toBe("rescue_boat");
    expect(surges.some((s) => s.zone.toLowerCase() === "unknown")).toBe(false);
  });
});
