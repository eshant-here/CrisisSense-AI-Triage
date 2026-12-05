// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockCookies = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = mockCookies.get(name);
      return value ? { name, value } : undefined;
    },
  }),
}));

vi.mock("@/server/db", () => ({
  db: {
    incident: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    verificationAction: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

import { signAccessJwt } from "@/server/security/auth";
import { GET as getIncidents } from "@/app/api/v1/incidents/route";
import { POST as postTriage } from "@/app/api/v1/messages/triage/route";
import { POST as postVerify } from "@/app/api/v1/incidents/[id]/verify/route";
import { GET as getAuditLogs } from "@/app/api/v1/audit-logs/route";
import { POST as postTrustEval } from "@/app/api/v1/trust/evaluate/route";

describe("API Route Security Guards (Auth, RBAC, CSRF, UUID)", () => {
  beforeEach(() => {
    mockCookies.clear();
  });

  it("rejects unauthenticated requests with 401 UNAUTHORIZED", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/incidents");
    const res = await getIncidents(req);
    expect(res.status).toBe(401);
  });

  it("blocks state-changing POST without CSRF token (403 CSRF_INVALID)", async () => {
    const token = await signAccessJwt({
      sub: "user-op",
      email: "op@crisissense.local",
      role: "OPERATOR",
      full_name: "Priya",
      preferred_locale: "en",
    });
    mockCookies.set("cs_access", token);
    mockCookies.set("cs_csrf", "csrf-secret-value");

    const req = new Request("http://localhost:3000/api/v1/messages/triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Flood in Sector 5" }),
    });

    const res = await postTriage(req);
    const body = await res.json();
    expect(res.status).toBe(403);
    expect(body.error.code).toBe("CSRF_INVALID");
  });

  it("blocks AUDITOR from mutating triage or verification routes (403 FORBIDDEN)", async () => {
    const token = await signAccessJwt({
      sub: "user-aud",
      email: "aud@crisissense.local",
      role: "AUDITOR",
      full_name: "Meera",
      preferred_locale: "bn",
    });
    mockCookies.set("cs_access", token);
    mockCookies.set("cs_csrf", "valid-csrf");

    const req = new Request("http://localhost:3000/api/v1/incidents/550e8400-e29b-41d4-a716-446655440000/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-csrf-token": "valid-csrf" },
      body: JSON.stringify({ action_type: "CONFIRM" }),
    });

    const res = await postVerify(req, {
      params: Promise.resolve({ id: "550e8400-e29b-41d4-a716-446655440000" }),
    });
    expect(res.status).toBe(403);
  });

  it("blocks OPERATOR from /audit-logs and /trust/evaluate (403 FORBIDDEN)", async () => {
    const token = await signAccessJwt({
      sub: "user-op",
      email: "op@crisissense.local",
      role: "OPERATOR",
      full_name: "Priya",
      preferred_locale: "en",
    });
    mockCookies.set("cs_access", token);
    mockCookies.set("cs_csrf", "valid-csrf");

    const auditRes = await getAuditLogs(new NextRequest("http://localhost:3000/api/v1/audit-logs"));
    expect(auditRes.status).toBe(403);

    const evalReq = new Request("http://localhost:3000/api/v1/trust/evaluate", {
      method: "POST",
      headers: { "x-csrf-token": "valid-csrf" },
    });
    const evalRes = await postTrustEval(evalReq);
    expect(evalRes.status).toBe(403);
  });

  it("returns 400 VALIDATION_ERROR on invalid UUID in /incidents/[id]/verify", async () => {
    const token = await signAccessJwt({
      sub: "user-op",
      email: "op@crisissense.local",
      role: "OPERATOR",
      full_name: "Priya",
      preferred_locale: "en",
    });
    mockCookies.set("cs_access", token);
    mockCookies.set("cs_csrf", "valid-csrf");

    const req = new Request("http://localhost:3000/api/v1/incidents/not-a-uuid/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-csrf-token": "valid-csrf" },
      body: JSON.stringify({ action_type: "CONFIRM" }),
    });

    const res = await postVerify(req, {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });
});
