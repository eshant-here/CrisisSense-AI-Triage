// @vitest-environment node
import { describe, expect, it } from "vitest";
import { canMergeIncidents, DedupCandidate } from "@/server/agents/deduper";

const OPEN_SALT_LAKE: DedupCandidate = {
  id: "inc-1",
  shortCode: "CS-1001",
  locationRaw: "Sector 5, Salt Lake",
  locationVerified: "Salt Lake Sector V",
  resourcesNeeded: ["rescue_boat"],
  status: "OPEN",
};

const OPEN_MISSING_LOC: DedupCandidate = {
  id: "inc-2",
  shortCode: "CS-1003",
  locationRaw: null,
  locationVerified: null,
  resourcesNeeded: ["medical_unit"],
  status: "OPEN",
};

describe("Location-Gated Deduplication Invariant", () => {
  it("NEVER merges when incoming location is null or unknown", () => {
    expect(canMergeIncidents(null, OPEN_SALT_LAKE)).toBe(false);
    expect(canMergeIncidents("", OPEN_SALT_LAKE)).toBe(false);
    expect(canMergeIncidents("unknown", OPEN_SALT_LAKE)).toBe(false);
    expect(canMergeIncidents(null, OPEN_MISSING_LOC)).toBe(false);
  });

  it("NEVER merges when candidate incident lacks location evidence", () => {
    expect(canMergeIncidents("Salt Lake", OPEN_MISSING_LOC)).toBe(false);
  });

  it("merges matching location reports on OPEN incidents", () => {
    expect(canMergeIncidents("Salt Lake Sector V", OPEN_SALT_LAKE)).toBe(true);
    expect(canMergeIncidents("Sector 5, Salt Lake", OPEN_SALT_LAKE)).toBe(true);
  });

  it("never merges into REJECTED or RESOLVED incidents", () => {
    expect(
      canMergeIncidents("Salt Lake Sector V", { ...OPEN_SALT_LAKE, status: "REJECTED" })
    ).toBe(false);
    expect(
      canMergeIncidents("Salt Lake Sector V", { ...OPEN_SALT_LAKE, status: "RESOLVED" })
    ).toBe(false);
  });
});
