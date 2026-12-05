// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockFindFirst = vi.fn();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "cs_access" ? { name, value: globalThis.__testJwt ?? "" } : undefined,
  }),
}));

vi.mock("@/server/db", () => ({
  db: {
    incident: {
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

declare global {
  var __testJwt: string | undefined;
}

import {
  clearNearbyCacheForTest,
  fetchNearbyEmergencyFacilities,
  haversineDistanceKm,
} from "@/server/integrations/nearby";
import { signAccessJwt } from "@/server/security/auth";
import { GET as getNearby } from "@/app/api/v1/map/nearby/route";

describe("1-2 km Nearby Facilities & Verified-Only Proximity Gate", () => {
  beforeEach(() => {
    clearNearbyCacheForTest();
    mockFindFirst.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("computes accurate Haversine distances in km", () => {
    // Salt Lake Sector V to nearby point (~1.1 km) vs Howrah (~9+ km)
    const near = haversineDistanceKm(22.5735, 88.4331, 22.581, 88.426);
    const far = haversineDistanceKm(22.5735, 88.4331, 22.5839, 88.3426);
    expect(near).toBeGreaterThan(0.8);
    expect(near).toBeLessThan(1.5);
    expect(far).toBeGreaterThan(8);
  });

  it("parses and sorts nearby Overpass shelters and hospitals within 2 km", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          elements: [
            {
              id: 101,
              lat: 22.582,
              lon: 88.439,
              tags: { name: "Sector V Relief School", amenity: "school" },
            },
            {
              id: 102,
              lat: 22.575,
              lon: 88.434,
              tags: { name: "Bidhannagar Sub-Divisional Hospital", amenity: "hospital" },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const items = await fetchNearbyEmergencyFacilities(22.5735, 88.4331, 2000, {
      bypassTestGuard: true,
    });
    expect(items).toHaveLength(2);
    expect(items[0]!.name).toBe("Bidhannagar Sub-Divisional Hospital");
    expect(items[0]!.distance_km).toBeLessThan(items[1]!.distance_km);
  });

  it("degrades gracefully to [] when Overpass fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Overpass timeout"));
    const items = await fetchNearbyEmergencyFacilities(22.5735, 88.4331, 2000, {
      bypassTestGuard: true,
    });
    expect(items).toEqual([]);
  });

  it("blocks /api/v1/map/nearby on unverified incidents (400 LOCATION_NOT_VERIFIED)", async () => {
    globalThis.__testJwt = await signAccessJwt({
      sub: "user-op",
      email: "op@crisissense.local",
      role: "OPERATOR",
      full_name: "Priya",
      preferred_locale: "en",
    });

    mockFindFirst.mockResolvedValueOnce({
      id: "550e8400-e29b-41d4-a716-446655440000",
      shortCode: "CS-1003",
      isLocationVerified: false,
      latitude: null,
      longitude: null,
    });

    const req = new NextRequest(
      "http://localhost:3000/api/v1/map/nearby?incident_id=550e8400-e29b-41d4-a716-446655440000"
    );
    const res = await getNearby(req);
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.error.code).toBe("LOCATION_NOT_VERIFIED");
  });
});
