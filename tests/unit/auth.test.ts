// @vitest-environment node
import { describe, expect, it } from "vitest";
import { registerSchema } from "@/lib/validators/auth";
import {
  hashPassword,
  signAccessJwt,
  signPasswordResetJwt,
  verifyAccessJwt,
  verifyPassword,
  verifyPasswordResetJwt,
} from "@/server/security/auth";
import { enforceRateLimit, enforceRateLimitDistributed } from "@/server/security/rate-limit";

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

  it("enforces strong mixed-class passwords on registration", () => {
    expect(
      registerSchema.safeParse({
        email: "op@crisissense.local",
        password: "alllowercasepassword",
        full_name: "Priya Sharma",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: "op@crisissense.local",
        password: "OperatorPass!2026",
        full_name: "Priya Sharma",
      }).success
    ).toBe(true);
  });

  it("signs and verifies password-reset JWTs bound to passwordHash fingerprint", async () => {
    const token = await signPasswordResetJwt({
      id: "user-123",
      email: "priya.operator@crisissense.local",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=1$salt$hash",
    });

    const decoded = await verifyPasswordResetJwt(token);
    expect(decoded.sub).toBe("user-123");
    expect(decoded.email).toBe("priya.operator@crisissense.local");
    expect(decoded.pwfp).toHaveLength(16);
  });

  it("falls back seamlessly in enforceRateLimitDistributed when Upstash is unconfigured", async () => {
    const key = `test-dist-${Date.now()}`;
    const first = await enforceRateLimitDistributed(key, 2);
    expect(first.remaining).toBe(1);
  });
});
