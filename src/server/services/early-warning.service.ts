import { db } from "@/server/db";
import { fetchPast3DaysWeather, IncomingStormRisk48h } from "@/server/integrations/weather";

export interface ZoneDemandSurgeItem {
  zone: string;
  incident_count: number;
  total_reports: number;
  total_people_reported: number;
  top_resources: Array<{ resource: string; count: number }>;
  surge_level: "SURGE_ALERT" | "WATCH" | "NORMAL";
  forecast_rain_48h_mm: number | null;
  forecast_wind_48h_kmh: number | null;
  incoming_storm_risk: IncomingStormRisk48h | "UNKNOWN";
}

export interface RawZoneIncidentInput {
  locationVerified: string | null;
  locationRaw: string | null;
  urgency: string;
  duplicateCount: number;
  peopleCount: number | null;
  resourcesNeeded: string[];
}

function normalizeZoneName(loc: string | null | undefined): string | null {
  if (!loc) return null;
  const trimmed = loc.trim();
  if (!trimmed || trimmed.toLowerCase() === "unknown" || trimmed.toLowerCase() === "null") {
    return null;
  }
  return trimmed;
}

/**
 * Aggregates real internal citizen resource demand per grounded location.
 * Strictly ignores null/missing-location incidents (zero hallucination).
 */
export function aggregateZoneDemandSurges(
  rows: RawZoneIncidentInput[]
): Omit<
  ZoneDemandSurgeItem,
  "forecast_rain_48h_mm" | "forecast_wind_48h_kmh" | "incoming_storm_risk"
>[] {
  const map = new Map<
    string,
    {
      displayZone: string;
      incidentCount: number;
      totalReports: number;
      totalPeople: number;
      hasUrgent: boolean;
      resources: Map<string, number>;
    }
  >();

  for (const row of rows) {
    const loc = normalizeZoneName(row.locationVerified ?? row.locationRaw);
    if (!loc) continue;

    const key = loc.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
    if (!key) continue;

    const entry = map.get(key) ?? {
      displayZone: loc,
      incidentCount: 0,
      totalReports: 0,
      totalPeople: 0,
      hasUrgent: false,
      resources: new Map<string, number>(),
    };

    entry.incidentCount += 1;
    entry.totalReports += Math.max(1, row.duplicateCount);
    entry.totalPeople += row.peopleCount ?? 0;
    if (row.urgency === "Critical" || row.urgency === "High") {
      entry.hasUrgent = true;
    }

    for (const res of row.resourcesNeeded) {
      const cleanRes = res.trim();
      if (!cleanRes) continue;
      entry.resources.set(cleanRes, (entry.resources.get(cleanRes) ?? 0) + Math.max(1, row.duplicateCount));
    }

    map.set(key, entry);
  }

  const results = Array.from(map.values()).map((entry) => {
    const topResources = Array.from(entry.resources.entries())
      .map(([resource, count]) => ({ resource, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);

    const surgeLevel: "SURGE_ALERT" | "WATCH" | "NORMAL" =
      entry.totalReports >= 2 || entry.incidentCount >= 2 || entry.totalPeople >= 5
        ? "SURGE_ALERT"
        : entry.hasUrgent
          ? "WATCH"
          : "NORMAL";

    return {
      zone: entry.displayZone,
      incident_count: entry.incidentCount,
      total_reports: entry.totalReports,
      total_people_reported: entry.totalPeople,
      top_resources: topResources,
      surge_level: surgeLevel,
    };
  });

  return results.sort((a, b) => {
    const rank = { SURGE_ALERT: 0, WATCH: 1, NORMAL: 2 };
    if (rank[a.surge_level] !== rank[b.surge_level]) {
      return rank[a.surge_level] - rank[b.surge_level];
    }
    return b.total_reports - a.total_reports;
  });
}

export async function getEarlyWarningSummary() {
  const openIncidents = await db.incident.findMany({
    where: {
      deletedAt: null,
      status: { in: ["OPEN", "IN_REVIEW"] },
    },
    select: {
      locationVerified: true,
      locationRaw: true,
      urgency: true,
      duplicateCount: true,
      peopleCount: true,
      resourcesNeeded: true,
    },
    take: 250,
  });

  const baseZones = aggregateZoneDemandSurges(
    openIncidents.map((inc) => ({
      locationVerified: inc.locationVerified,
      locationRaw: inc.locationRaw,
      urgency: inc.urgency,
      duplicateCount: inc.duplicateCount,
      peopleCount: inc.peopleCount,
      resourcesNeeded: Array.isArray(inc.resourcesNeeded) ? inc.resourcesNeeded.map(String) : [],
    }))
  ).slice(0, 5);

  const enriched: ZoneDemandSurgeItem[] = await Promise.all(
    baseZones.map(async (zone) => {
      const weather = await fetchPast3DaysWeather(zone.zone);
      return {
        ...zone,
        forecast_rain_48h_mm: weather ? weather.forecastRain48hMm : null,
        forecast_wind_48h_kmh: weather ? weather.forecastMaxWind48hKmh : null,
        incoming_storm_risk: weather ? weather.incomingStormRisk : "UNKNOWN",
      };
    })
  );

  return {
    zones: enriched,
    disclaimer:
      "Derived strictly from CrisisSense internal report clusters + Open-Meteo 48h forecast (no external private order feeds).",
  };
}
