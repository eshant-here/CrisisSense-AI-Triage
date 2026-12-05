// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hashPassword, signAccessJwt, verifyAccessJwt, verifyPassword } from "@/server/security/auth";
import { enforceRateLimit } from "@/server/security/rate-limit";

describe("Auth & Rate Limiting", () => {
  it("hashes and verifies passwords with Argon2id", async () => {
    const hash = await hashPassword("OperatorPass!2026");
    expect(hash).toContain("$argon2id$");
    expect(await verifyPassword(hash, "OperatorPass!2026")).toBe(true);
    expect(await verifyPassword(hash, "WrongPassword")).toBe(false);
  });

  it("signs and verifies access JWTs", async () => {
    const token = await signAccessJwt({
      sub: "user-123",
      email: "priya.operator@crisissense.local",
      role: "OPERATOR",
      full_name: "Priya Sharma",
      preferred_locale: "en",
    });

    const payload = await verifyAccessJwt(token);
    expect(payload.sub).toBe("user-123");
    expect(payload.role).toBe("OPERATOR");
    expect(payload.email).toBe("priya.operator@crisissense.local");
  });

  it("blocks requests exceeding sliding-window rate limit", () => {
    const key = `test-rate-${Date.now()}`;
    expect(enforceRateLimit(key, 2).remaining).toBe(1);
    expect(enforceRateLimit(key, 2).remaining).toBe(0);
    expect(() => enforceRateLimit(key, 2)).toThrowError(/Too many requests/i);
  });
});
