import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import {
  clearSessionCookies,
  hashToken,
  issueSessionCookies,
  REFRESH_COOKIE,
} from "@/server/security/auth";
import { AppError, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, getClientIp } from "@/server/security/rate-limit";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    enforceRateLimit(`auth:refresh:${getClientIp(request.headers)}`, 20);
    const cookieStore = await cookies();
    const rawRefresh = cookieStore.get(REFRESH_COOKIE)?.value;
    if (!rawRefresh) {
      throw new AppError(401, "REFRESH_TOKEN_INVALID", "Refresh token missing.");
    }

    const tokenHash = hashToken(rawRefresh);
    const existing = await db.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing) {
      throw new AppError(401, "REFRESH_TOKEN_INVALID", "Refresh token invalid.");
    }

    // Reuse detection: if a previously revoked refresh token is replayed, revoke all user sessions
    if (existing.revokedAt) {
      await db.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const res = errorResponse(
        new AppError(401, "REFRESH_TOKEN_REUSED", "Session revoked due to token reuse detection."),
        requestId
      );
      clearSessionCookies(res);
      return res;
    }

    if (existing.expiresAt < new Date() || !existing.user.isActive || existing.user.deletedAt) {
      throw new AppError(401, "REFRESH_TOKEN_INVALID", "Refresh token expired.");
    }

    await db.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    const response = NextResponse.json({ data: { refreshed: true } }, { status: 200 });
    await issueSessionCookies(response, existing.user);
    return response;
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
