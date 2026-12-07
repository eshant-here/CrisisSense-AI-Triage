import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import {
  clearSessionCookies,
  hashToken,
  issueSessionCookies,
  REFRESH_COOKIE,
  verifySameOrigin,
} from "@/server/security/auth";
import { AppError, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimitDistributed, getClientIp, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    verifySameOrigin(request);
    const rl = await enforceRateLimitDistributed(`auth:refresh:${getClientIp(request.headers)}`, 20);
    const cookieStore = await cookies();
    const rawRefresh = cookieStore.get(REFRESH_COOKIE)?.value;
    if (!rawRefresh) {
      throw new AppError(401, "REFRESH_TOKEN_INVALID", "Refresh token missing.");
    }

    const tokenHash = hashToken(rawRefresh);
    const outcome = await db.$transaction(async (tx) => {
      const existing = await tx.refreshToken.findUnique({
        where: { tokenHash },
        include: { user: true },
      });

      if (!existing) {
        return { kind: "invalid" as const };
      }

      // Reuse detection: if a previously revoked refresh token is replayed, revoke all user sessions
      if (existing.revokedAt) {
        await tx.refreshToken.updateMany({
          where: { userId: existing.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return { kind: "reused" as const };
      }

      if (existing.expiresAt < new Date() || !existing.user.isActive || existing.user.deletedAt) {
        return { kind: "invalid" as const };
      }

      // Conditional update prevents concurrent requests from rotating the same token twice
      const updated = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      if (updated.count !== 1) {
        await tx.refreshToken.updateMany({
          where: { userId: existing.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return { kind: "reused" as const };
      }

      return { kind: "ok" as const, user: existing.user };
    });

    if (outcome.kind === "invalid") {
      throw new AppError(401, "REFRESH_TOKEN_INVALID", "Refresh token invalid or expired.");
    }

    if (outcome.kind === "reused") {
      const res = errorResponse(
        new AppError(401, "REFRESH_TOKEN_REUSED", "Session revoked due to token reuse detection."),
        requestId
      );
      clearSessionCookies(res);
      return withRateLimitHeaders(res, rl);
    }

    const response = NextResponse.json({ data: { refreshed: true } }, { status: 200 });
    await issueSessionCookies(response, outcome.user);
    return withRateLimitHeaders(response, rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
