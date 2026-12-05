import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireAuth } from "@/server/security/auth";
import { AppError, assertValidUuid, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import {
  fetchNearbyEmergencyFacilities,
  haversineDistanceKm,
} from "@/server/integrations/nearby";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:map-nearby:${user.sub}`, 120);

    const incidentId = request.nextUrl.searchParams.get("incident_id") ?? "";
    assertValidUuid(incidentId, "incident_id");

    const target = await db.incident.findFirst({
      where: { id: incidentId, deletedAt: null },
      select: {
        id: true,
        shortCode: true,
        isLocationVerified: true,
        latitude: true,
        longitude: true,
      },
    });

    if (!target) {
      throw new AppError(404, "INCIDENT_NOT_FOUND", "Incident not found.");
    }

    // Hard safety gate: never run proximity lookups on unverified or missing coordinates
    if (!target.isLocationVerified || target.latitude === null || target.longitude === null) {
      throw new AppError(
        400,
        "LOCATION_NOT_VERIFIED",
        "Proximity analysis is only available for human-verified incident coordinates."
      );
    }

    const [otherVerified, facilities] = await Promise.all([
      db.incident.findMany({
        where: {
          deletedAt: null,
          id: { not: target.id },
          status: { in: ["OPEN", "IN_REVIEW"] },
          isLocationVerified: true,
          latitude: { not: null },
          longitude: { not: null },
        },
        select: {
          id: true,
          shortCode: true,
          urgency: true,
          locationVerified: true,
          latitude: true,
          longitude: true,
          peopleCount: true,
        },
      }),
      fetchNearbyEmergencyFacilities(target.latitude, target.longitude, 2000),
    ]);

    const nearbyIncidents = otherVerified
      .map((inc) => ({
        id: inc.id,
        short_code: inc.shortCode,
        urgency: inc.urgency,
        location_verified: inc.locationVerified,
        people_count: inc.peopleCount,
        distance_km: haversineDistanceKm(
          target.latitude!,
          target.longitude!,
          inc.latitude!,
          inc.longitude!
        ),
      }))
      .filter((inc) => inc.distance_km <= 2.0)
      .sort((a, b) => a.distance_km - b.distance_km);

    return NextResponse.json(
      {
        data: {
          radius_km: 2,
          nearby_incidents: nearbyIncidents,
          nearby_facilities: facilities,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
