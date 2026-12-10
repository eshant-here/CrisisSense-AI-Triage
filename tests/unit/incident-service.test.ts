// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/integrations/geocoder", () => ({
  resolveVerifiedCoordinates: vi.fn().mockResolvedValue({
    latitude: 22.5735,
    longitude: 88.4331,
  }),
}));

import {
  buildQueuedWhereClause,
  buildVerificationSnapshot,
  resolveVerificationUpdates,
} from "@/server/services/incident.service";

describe("Incident Service Verification & Query Helpers", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("captures symmetric audit snapshot payloads", () => {
    const snapshot = buildVerificationSnapshot({
      urgency: "Critical",
      status: "OPEN",
      verificationStatus: "CONFIRMED",
      needsHumanVerification: false,
      locationVerified: "Salt Lake Sector V",
      latitude: 22.5735,
      longitude: 88.4331,
      isLocationVerified: true,
      peopleCount: 4,
      injuriesSummary: "Chest injury",
      reason: "Four people trapped in flood.",
    });

    expect(snapshot).toEqual({
      urgency: "Critical",
      status: "OPEN",
      verification_status: "CONFIRMED",
      needs_human_verification: false,
      location_verified: "Salt Lake Sector V",
      latitude: 22.5735,
      longitude: 88.4331,
      is_location_verified: true,
      people_count: 4,
      injuries_summary: "Chest injury",
      reason: "Four people trapped in flood.",
    });
  });

  it("builds filtered Prisma where clauses safely", () => {
    const where = buildQueuedWhereClause({
      urgency: "Critical, High",
      needsHumanVerification: "true",
      search: "CS-1001",
    });

    expect(where.deletedAt).toBeNull();
    expect(where.urgency).toEqual({ in: ["Critical", "High"] });
    expect(where.needsHumanVerification).toBe(true);
    expect(where.OR).toHaveLength(4);
  });

  it("sanitizes edits, resolves verified coords on CONFIRM/EDIT, and blocks REJECT location promotion", async () => {
    const existing = {
      urgency: "High",
      locationRaw: "Howrah Station",
      locationVerified: null,
      latitude: null,
      longitude: null,
      peopleCount: 2,
      injuriesSummary: null,
      resourcesNeeded: ["medical_unit"],
      reason: "Live electric pole hazard.",
    };

    const edited = await resolveVerificationUpdates({
      existing,
      input: {
        action_type: "EDIT",
        edits: {
          urgency: "Critical",
          location_verified: "<b>Howrah Station Gate 2</b>",
          reason: "<script>alert(1)</script>Confirmed live wire in floodwater.",
          resources_needed: ["rescue_boat", "power_isolation_team"],
        },
        operator_note: "Confirmed with caller.",
      },
    });

    expect(edited.urgency).toBe("Critical");
    expect(edited.isLocationVerified).toBe(true);
    expect(edited.locationVerified).toBe("Howrah Station Gate 2");
    expect(edited.latitude).toBe(22.5735);
    expect(edited.reason).not.toContain("<script>");

    const rejected = await resolveVerificationUpdates({
      existing,
      input: {
        action_type: "REJECT",
        edits: {
          location_verified: "Fake Location",
        },
        operator_note: "Prank call.",
      },
    });

    expect(rejected.status).toBe("REJECTED");
    expect(rejected.verificationStatus).toBe("REJECTED");
    expect(rejected.isLocationVerified).toBe(false);
    expect(rejected.locationVerified).toBeNull();
  });
});
