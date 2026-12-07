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
    rawMessage: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    user: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
  },
}));

import { db } from "@/server/db";
import { middleware } from "@/middleware";
import { signAccessJwt } from "@/server/security/auth";
import { encryptRawText } from "@/server/security/pii-masker";
import { GET as getIncidents } from "@/app/api/v1/incidents/route";
import { POST as postTriage } from "@/app/api/v1/messages/triage/route";
import { GET as getMessages } from "@/app/api/v1/messages/route";
import { GET as getMessageReveal } from "@/app/api/v1/messages/[id]/reveal/route";
import { GET as getAdminUsers } from "@/app/api/v1/admin/users/route";
import { PATCH as patchAdminUser } from "@/app/api/v1/admin/users/[id]/route";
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

  it("validates query params and sets X-RateLimit-* headers on /incidents, /audit-logs, and /messages", async () => {
    const token = await signAccessJwt({
      sub: "user-sup",
      email: "sup@crisissense.local",
      role: "SUPERVISOR",
      full_name: "Arjun",
      preferred_locale: "hi",
    });
    mockCookies.set("cs_access", token);

    const badIncidentsRes = await getIncidents(
      new NextRequest("http://localhost:3000/api/v1/incidents?page=abc")
    );
    expect(badIncidentsRes.status).toBe(400);

    const badAuditRes = await getAuditLogs(
      new NextRequest("http://localhost:3000/api/v1/audit-logs?action_type=DROP_TABLE")
    );
    expect(badAuditRes.status).toBe(400);

    const badMsgRes = await getMessages(
      new NextRequest("http://localhost:3000/api/v1/messages?incident_id=not-a-uuid")
    );
    expect(badMsgRes.status).toBe(400);

    const okRes = await getIncidents(new NextRequest("http://localhost:3000/api/v1/incidents"));
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("X-RateLimit-Limit")).toBe("180");
    expect(okRes.headers.get("X-RateLimit-Remaining")).toBeTruthy();
  });

  it("blocks cross-origin POST requests with 403 ORIGIN_FORBIDDEN", async () => {
    const token = await signAccessJwt({
      sub: "user-op",
      email: "op@crisissense.local",
      role: "OPERATOR",
      full_name: "Priya",
      preferred_locale: "en",
    });
    mockCookies.set("cs_access", token);
    mockCookies.set("cs_csrf", "valid-csrf");

    const req = new Request("http://localhost:3000/api/v1/messages/triage", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Host: "localhost:3000",
        Origin: "https://evil.example.com",
        "x-csrf-token": "valid-csrf",
      },
      body: JSON.stringify({ text: "Flood in Sector 5" }),
    });

    const res = await postTriage(req);
    const body = await res.json();
    expect(res.status).toBe(403);
    expect(body.error.code).toBe("ORIGIN_FORBIDDEN");
  });

  it("restricts PII reveal to SUPERVISOR/AUDITOR/ADMIN and decrypts rawTextEncrypted", async () => {
    const opToken = await signAccessJwt({
      sub: "user-op",
      email: "op@crisissense.local",
      role: "OPERATOR",
      full_name: "Priya",
      preferred_locale: "en",
    });
    mockCookies.set("cs_access", opToken);

    const msgId = "550e8400-e29b-41d4-a716-446655440000";
    const opRes = await getMessageReveal(new Request(`http://localhost:3000/api/v1/messages/${msgId}/reveal`), {
      params: Promise.resolve({ id: msgId }),
    });
    expect(opRes.status).toBe(403);

    const audToken = await signAccessJwt({
      sub: "user-aud",
      email: "aud@crisissense.local",
      role: "AUDITOR",
      full_name: "Meera",
      preferred_locale: "bn",
    });
    mockCookies.set("cs_access", audToken);

    vi.mocked(db.rawMessage.findFirst).mockResolvedValueOnce({
      id: msgId,
      incidentId: "660e8400-e29b-41d4-a716-446655440001",
      maskedText: "Help [PHONE_MASKED_1234]",
      rawTextEncrypted: encryptRawText("Help +919876541234"),
      piiDetected: true,
      createdAt: new Date(),
    } as never);

    const audRes = await getMessageReveal(new Request(`http://localhost:3000/api/v1/messages/${msgId}/reveal`), {
      params: Promise.resolve({ id: msgId }),
    });
    const audJson = await audRes.json();
    expect(audRes.status).toBe(200);
    expect(audJson.data.unmasked_text).toBe("Help +919876541234");
    expect(audJson.data.encrypted_original_available).toBe(true);
  });

  it("restricts /admin/users to ADMIN and blocks self-disable", async () => {
    const supToken = await signAccessJwt({
      sub: "user-sup",
      email: "sup@crisissense.local",
      role: "SUPERVISOR",
      full_name: "Arjun",
      preferred_locale: "hi",
    });
    mockCookies.set("cs_access", supToken);

    const supRes = await getAdminUsers(new NextRequest("http://localhost:3000/api/v1/admin/users"));
    expect(supRes.status).toBe(403);

    const adminId = "550e8400-e29b-41d4-a716-446655440099";
    const adminToken = await signAccessJwt({
      sub: adminId,
      email: "admin@crisissense.local",
      role: "ADMIN",
      full_name: "Admin",
      preferred_locale: "en",
    });
    mockCookies.set("cs_access", adminToken);
    mockCookies.set("cs_csrf", "valid-csrf");

    const selfDisableRes = await patchAdminUser(
      new Request(`http://localhost:3000/api/v1/admin/users/${adminId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-csrf-token": "valid-csrf" },
        body: JSON.stringify({ is_active: false }),
      }),
      { params: Promise.resolve({ id: adminId }) }
    );
    expect(selfDisableRes.status).toBe(409);
  });

  it("sets per-request nonce-based script-src CSP header in middleware", async () => {
    const res = await middleware(new NextRequest("http://localhost:3000/login"));
    const csp = res.headers.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("script-src 'self' 'nonce-");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("object-src 'none'");
  });
});
